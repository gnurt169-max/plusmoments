import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import { isAdsCopilotOwner, isSuperAdminUser } from '@/lib/rbac';
import {
  hydrateRowForPrismaInsert,
  isLocalhostHost,
  SNAPSHOT_SCHEMA_VERSION,
  SNAPSHOT_TABLES,
} from '@/lib/db-snapshot';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const CHUNK_SIZE = 200;

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập.' }, { status: 401 });
    }
    if (!isSuperAdminUser(session) && !isAdsCopilotOwner(session)) {
      return NextResponse.json(
        { success: false, error: '403 Forbidden — Chỉ dành riêng cho Super Admin.' },
        { status: 403 }
      );
    }

    // Safety guard against accidental Production overwrite
    const host = request.headers.get('host') || '';
    const isLocal = process.env.NODE_ENV !== 'production' || isLocalhostHost(host);

    let snapshotPayload: any = null;
    let confirmProductionOverwrite = false;

    const contentType = request.headers.get('content-type') || '';
    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file');
      confirmProductionOverwrite = String(formData.get('confirmProductionOverwrite') || '') === 'true';
      if (!file || !(file instanceof File)) {
        return NextResponse.json(
          { success: false, error: 'Vui lòng chọn file snapshot .json hợp lệ.' },
          { status: 400 }
        );
      }
      const rawText = await file.text();
      snapshotPayload = JSON.parse(rawText);
    } else {
      const body = await request.json();
      confirmProductionOverwrite = Boolean(body?.confirmProductionOverwrite);
      snapshotPayload = body?.snapshot || body;
    }

    if (!isLocal && !confirmProductionOverwrite) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Bị chặn bởi cơ chế bảo vệ Production! Để ghi đè lên Production, bắt buộc xác nhận confirmProductionOverwrite: true.',
          requiresProductionConfirm: true,
        },
        { status: 403 }
      );
    }

    if (
      !snapshotPayload ||
      typeof snapshotPayload !== 'object' ||
      snapshotPayload.schemaVersion !== SNAPSHOT_SCHEMA_VERSION ||
      !snapshotPayload.data ||
      typeof snapshotPayload.data !== 'object'
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'File JSON không đúng định dạng PlusMoments Snapshot (thiếu schemaVersion "1.0" hoặc data).',
        },
        { status: 400 }
      );
    }

    const incomingData = snapshotPayload.data as Record<string, any[]>;
    const importedCounts: Record<string, number> = {};
    const expectedCounts: Record<string, number> = {};
    const skippedTables: string[] = [];

    for (const table of SNAPSHOT_TABLES) {
      const rows = incomingData[table.key];
      if (Array.isArray(rows)) {
        expectedCounts[table.key] = rows.length;
      }
    }

    // Run entire overwrite inside a single Prisma transaction (timeout 120s)
    // Deletes in REVERSE topological order (children first) and inserts in FORWARD order (parents first:
    // MediaFolder before MediaFile, Album before AlbumMedia, etc.), in batches of 200 rows.
    await prisma.$transaction(
      async (tx) => {
        const txAny = tx as unknown as Record<string, any>;

        // Optional: disable FK triggers if DB role has superuser privileges (safely ignored otherwise via SAVEPOINT)
        let replicaModeEnabled = false;
        try {
          await tx.$executeRawUnsafe('SAVEPOINT sp_replica_role');
          await tx.$executeRawUnsafe("SET LOCAL session_replication_role = 'replica'");
          replicaModeEnabled = true;
        } catch {
          try {
            await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT sp_replica_role');
          } catch {
            // ignore
          }
        }

        // 1. Delete existing rows in REVERSE order (children -> parents) for every table present in snapshot
        for (const table of [...SNAPSHOT_TABLES].reverse()) {
          if (!Array.isArray(incomingData[table.key])) continue;
          const delegate = txAny[table.delegate];
          if (!delegate || typeof delegate.deleteMany !== 'function') continue;
          await delegate.deleteMany({});
        }

        // 2. Insert snapshot rows in FORWARD order (parents -> children) in batches of 200
        for (const table of SNAPSHOT_TABLES) {
          const rows = incomingData[table.key];
          if (!Array.isArray(rows)) continue;
          const delegate = txAny[table.delegate];
          if (!delegate || typeof delegate.createMany !== 'function') {
            skippedTables.push(table.key);
            continue;
          }

          if (rows.length === 0) {
            importedCounts[table.key] = 0;
            continue;
          }

          let insertedForTable = 0;
          for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
            const batch = rows.slice(i, i + CHUNK_SIZE).map(hydrateRowForPrismaInsert);
            const res = await delegate.createMany({
              data: batch,
              skipDuplicates: true,
            });
            insertedForTable += Number(res?.count ?? batch.length);
          }
          importedCounts[table.key] = insertedForTable;
        }

        if (replicaModeEnabled) {
          try {
            await tx.$executeRawUnsafe("SET LOCAL session_replication_role = 'origin'");
          } catch {
            // ignore
          }
        }
      },
      {
        maxWait: 15000,
        timeout: 120000,
      }
    );

    const parity = SNAPSHOT_TABLES.filter((t) => expectedCounts[t.key] !== undefined).map((t) => {
      const expectedCount = expectedCounts[t.key] || 0;
      const importedCount = importedCounts[t.key] || 0;
      return {
        key: t.key,
        label: t.label,
        expectedCount,
        importedCount,
        matched: expectedCount === importedCount,
      };
    });

    const totalExpected = Object.values(expectedCounts).reduce((sum, n) => sum + n, 0);
    const totalImported = Object.values(importedCounts).reduce((sum, n) => sum + n, 0);

    return NextResponse.json({
      success: true,
      environment: isLocal ? 'LOCALHOST' : 'PRODUCTION',
      sourceHost: snapshotPayload.sourceHost || 'unknown',
      exportedAt: snapshotPayload.exportedAt || null,
      totalExpected,
      totalImported,
      expectedCounts,
      importedCounts,
      parity,
      skippedTables,
      message: `Đã nạp thành công ${totalImported.toLocaleString('vi-VN')}/${totalExpected.toLocaleString('vi-VN')} bản ghi từ snapshot (${
        snapshotPayload.sourceHost || 'Production'
      }) vào cơ sở dữ liệu!`,
    });
  } catch (error: any) {
    console.error('[SNAPSHOT_IMPORT_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi khi nạp dữ liệu snapshot.' },
      { status: 500 }
    );
  }
}
