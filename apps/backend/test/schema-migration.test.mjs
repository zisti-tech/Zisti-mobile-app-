import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'src/database/migrations');

describe('Delivery Partner Schema Migration (Task 06B)', () => {
  const migrationPath = path.join(MIGRATIONS_DIR, '0002_delivery_partner_schema.sql');
  const sql = fs.readFileSync(migrationPath, 'utf8');

  it('orders migration files sequentially for the existing migrator', () => {
    const files = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql'))
      .sort();
    assert.deepEqual(files, [
      '0001_initial_migrations_table.sql',
      '0002_delivery_partner_schema.sql',
      '0003_partner_otp_challenges.sql',
      '0004_partner_onboarding_fields.sql',
      '0005_delivery_dispatch_fields.sql',
      '0006_delivery_lifecycle_and_otp.sql',
      '0007_admin_auth_and_audit.sql',
      '0008_partner_push_notifications.sql',
      '0009_partner_sos_and_support.sql',
    ]);
  });

  it('creates all 10 Delivery Partner tables and avoids Customer/Restaurant ownership tables', () => {
    const expectedTables = [
      'partners',
      'partner_sessions',
      'partner_vehicles',
      'partner_documents',
      'delivery_assignments',
      'delivery_location_history',
      'delivery_events',
      'delivery_otp_attempts',
      'partner_payouts',
      'partner_earnings',
    ];

    for (const table of expectedTables) {
      assert.match(
        sql,
        new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`, 'i'),
        `Missing CREATE TABLE for ${table}`,
      );
    }

    for (const forbidden of ['customers', 'restaurants', 'menu_items', 'carts', 'payments']) {
      assert.doesNotMatch(
        sql,
        new RegExp(`CREATE TABLE IF NOT EXISTS ${forbidden}\\b`, 'i'),
      );
    }
  });

  it('does not embed explicit BEGIN/COMMIT because migrator.ts wraps each file in a transaction', () => {
    assert.doesNotMatch(sql, /^\s*(BEGIN|COMMIT)\s*;/im);
  });

  it('enforces security/privacy columns and key indexes', () => {
    assert.match(sql, /refresh_token_hash\s+TEXT\s+NOT\s+NULL/);
    assert.match(sql, /storage_object_key\s+TEXT\s+NOT\s+NULL/);
    assert.match(sql, /delivery_otp_hash\s+TEXT/);
    assert.match(sql, /bank_account_encrypted\s+TEXT/);
    assert.match(sql, /bank_account_last4\s+VARCHAR\(4\)/);
    assert.match(sql, /idx_delivery_location_assignment_time/);
    assert.match(sql, /idx_partner_earnings_partner_earned/);
    assert.match(sql, /idx_partner_payouts_partner_initiated/);
  });
});
