import { withTransaction, txGet, txRun } from './db';

type AssignTierInput = {
  modeId: number;
  playerName: string;
  tierId: number | null;
  testerId: number;
  notes?: string;
};

// Records a completed test and moves the player into the selected tier. A player
// can only be in one tier per mode, so re-testing removes the previous entry.
export async function assignTier(input: AssignTierInput) {
  const { modeId, playerName, tierId, testerId, notes = '' } = input;
  return withTransaction(async (tx) => {
    const result = await txRun(
      tx,
      'INSERT INTO tests(mode_id,player_name,tester_id,result_tier_id,notes) VALUES(?,?,?,?,?)',
      modeId,
      playerName,
      testerId,
      tierId,
      notes,
    );
    if (tierId) {
      await txRun(
        tx,
        `DELETE FROM players_in_tiers WHERE player_name=? COLLATE NOCASE AND tier_id IN (
          SELECT t.id FROM tiers t JOIN tier_lists l ON l.id=t.tier_list_id WHERE l.mode_id=?)`,
        playerName,
        modeId,
      );
      const maxRow = await txGet<{ n: number }>(
        tx,
        'SELECT COALESCE(MAX(position),-1)+1 n FROM players_in_tiers WHERE tier_id=?',
        tierId,
      );
      await txRun(
        tx,
        "INSERT INTO players_in_tiers(tier_id,player_name,position,status) VALUES(?,?,?,'active')",
        tierId,
        playerName,
        maxRow?.n ?? 0,
      );
      await txRun(tx, 'UPDATE tier_lists SET updated_at=CURRENT_TIMESTAMP WHERE mode_id=?', modeId);
    }
    return result.lastInsertRowid;
  });
}
