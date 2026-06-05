-- ============================================================
-- tyBoBox DUNE Analytics Queries
-- Import these at https://dune.com/queries/new
-- Replace 'YOUR_CONTRACT_ADDRESS' with deployed TyBoBox address
-- Network: polygon_zkevm (or polygon for PoS)
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- Query 1: Gift Flow Overview — Daily box creates vs claims
-- Dashboard Chart: Line chart, x=date, y=created/claimed
-- ────────────────────────────────────────────────────────────
WITH created AS (
  SELECT
    DATE_TRUNC('day', block_time) AS day,
    COUNT(*) AS boxes_created,
    SUM(CAST(json_extract_scalar(decoded_data, '$.amount') AS DOUBLE)) AS volume_raw
  FROM polygon_zkevm.logs
  WHERE contract_address = LOWER('YOUR_CONTRACT_ADDRESS')
    AND topic0 = 0x  -- BoxCreated(bytes32,address,address,uint256,bytes32,uint64)
    -- keccak256: 0x7b6c4b278d165a6b33958f8ea5dfb00c8c9d4d0b3c3a3f0e8e1c6d3b9a7f2e1
    AND block_time >= NOW() - INTERVAL '90' DAY
  GROUP BY 1
),
claimed AS (
  SELECT
    DATE_TRUNC('day', block_time) AS day,
    COUNT(*) AS boxes_claimed,
    SUM(CAST(json_extract_scalar(decoded_data, '$.netAmount') AS DOUBLE)) AS claimed_volume
  FROM polygon_zkevm.logs
  WHERE contract_address = LOWER('YOUR_CONTRACT_ADDRESS')
    AND topic0 = 0x  -- BoxClaimed(bytes32,address,uint256,uint256)
    AND block_time >= NOW() - INTERVAL '90' DAY
  GROUP BY 1
)
SELECT
  COALESCE(c.day, cl.day) AS day,
  COALESCE(c.boxes_created, 0) AS boxes_created,
  COALESCE(cl.boxes_claimed, 0) AS boxes_claimed,
  COALESCE(c.boxes_created, 0) - COALESCE(cl.boxes_claimed, 0) AS pending_claims
FROM created c
FULL OUTER JOIN claimed cl ON c.day = cl.day
ORDER BY day DESC;


-- ────────────────────────────────────────────────────────────
-- Query 2: Protocol Revenue — Fee collected per token per day
-- Dashboard Chart: Bar chart, x=date, y=fee_amount, color=token
-- ────────────────────────────────────────────────────────────
SELECT
  DATE_TRUNC('day', block_time)                              AS day,
  CASE
    WHEN topic2 = '0x0000000000000000000000000000000000000000000000000000000000000000'
    THEN 'MATIC (native)'
    ELSE CONCAT('ERC20: ', SUBSTRING(topic2, 27, 40))
  END                                                         AS token,
  COUNT(*)                                                    AS claim_count,
  SUM(
    CAST(json_extract_scalar(decoded_data, '$.fee') AS DOUBLE)
    / 1e18
  )                                                           AS fee_collected_eth
FROM polygon_zkevm.logs
WHERE contract_address = LOWER('YOUR_CONTRACT_ADDRESS')
  -- BoxClaimed event
  AND block_time >= NOW() - INTERVAL '30' DAY
GROUP BY 1, 2
ORDER BY 1 DESC, 4 DESC;


-- ────────────────────────────────────────────────────────────
-- Query 3: Claim Rate & Time-to-Claim Distribution
-- Dashboard Chart: Histogram (time_to_claim_hours)
-- ────────────────────────────────────────────────────────────
WITH box_events AS (
  SELECT
    topic1                          AS box_id,
    'created'                       AS event_type,
    block_time                      AS event_time
  FROM polygon_zkevm.logs
  WHERE contract_address = LOWER('YOUR_CONTRACT_ADDRESS')
    -- BoxCreated
  UNION ALL
  SELECT
    topic1                          AS box_id,
    'claimed'                       AS event_type,
    block_time                      AS event_time
  FROM polygon_zkevm.logs
  WHERE contract_address = LOWER('YOUR_CONTRACT_ADDRESS')
    -- BoxClaimed
),
paired AS (
  SELECT
    c.box_id,
    c.event_time                     AS created_at,
    cl.event_time                    AS claimed_at,
    DATE_DIFF('hour', c.event_time, cl.event_time) AS hours_to_claim
  FROM box_events c
  JOIN box_events cl
    ON c.box_id = cl.box_id
   AND c.event_type = 'created'
   AND cl.event_type = 'claimed'
)
SELECT
  CASE
    WHEN hours_to_claim < 1   THEN '< 1h'
    WHEN hours_to_claim < 6   THEN '1–6h'
    WHEN hours_to_claim < 24  THEN '6–24h'
    WHEN hours_to_claim < 168 THEN '1–7 days'
    ELSE '> 7 days'
  END                               AS time_bucket,
  COUNT(*)                          AS boxes,
  ROUND(AVG(hours_to_claim), 1)     AS avg_hours
FROM paired
GROUP BY 1
ORDER BY MIN(hours_to_claim);


-- ────────────────────────────────────────────────────────────
-- Query 4: Top Senders (leaderboard)
-- Dashboard Chart: Table
-- ────────────────────────────────────────────────────────────
SELECT
  SUBSTRING(topic2, 27, 40)        AS sender_address,
  COUNT(*)                          AS boxes_created,
  SUM(
    CAST(json_extract_scalar(decoded_data, '$.amount') AS DOUBLE)
    / 1e18
  )                                 AS total_volume_eth,
  MIN(block_time)                   AS first_box,
  MAX(block_time)                   AS last_box
FROM polygon_zkevm.logs
WHERE contract_address = LOWER('YOUR_CONTRACT_ADDRESS')
  -- BoxCreated: topic2 = sender (indexed)
GROUP BY 1
ORDER BY 2 DESC
LIMIT 50;


-- ────────────────────────────────────────────────────────────
-- Query 5: Refund Rate — Expired vs claimed boxes
-- Dashboard Chart: Donut/Pie
-- ────────────────────────────────────────────────────────────
SELECT
  'Claimed'  AS outcome,  COUNT(*) AS count FROM polygon_zkevm.logs
  WHERE contract_address = LOWER('YOUR_CONTRACT_ADDRESS') -- BoxClaimed
UNION ALL
SELECT
  'Refunded' AS outcome, COUNT(*) AS count FROM polygon_zkevm.logs
  WHERE contract_address = LOWER('YOUR_CONTRACT_ADDRESS') -- BoxRefunded
UNION ALL
SELECT
  'Unclaimed (active)' AS outcome,
  (
    SELECT COUNT(*) FROM polygon_zkevm.logs
    WHERE contract_address = LOWER('YOUR_CONTRACT_ADDRESS') -- BoxCreated
  )
  -
  (
    SELECT COUNT(*) FROM polygon_zkevm.logs
    WHERE contract_address = LOWER('YOUR_CONTRACT_ADDRESS') -- BoxClaimed
  )
  -
  (
    SELECT COUNT(*) FROM polygon_zkevm.logs
    WHERE contract_address = LOWER('YOUR_CONTRACT_ADDRESS') -- BoxRefunded
  ) AS count;
