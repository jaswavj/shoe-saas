-- Footwear: size + color stock per item
-- Run once on an existing database. New installs get these columns from data.sql.
-- The app also adds missing columns automatically on startup.

ALTER TABLE prod_batch
  ADD COLUMN size VARCHAR(50) NOT NULL DEFAULT '',
  ADD COLUMN color VARCHAR(50) NOT NULL DEFAULT '';

ALTER TABLE prod_bill_details
  ADD COLUMN batch_id INT NULL;

ALTER TABLE prod_quotation_details
  ADD COLUMN batch_id INT NULL;

ALTER TABLE prod_purchase_details
  ADD COLUMN batch_id INT NULL;

ALTER TABLE prod_purchase_return_details
  ADD COLUMN batch_id INT NULL;

-- Backfill billed / purchased lines to the product's existing batch (one batch per old product).
UPDATE prod_bill_details bd
  JOIN prod_batch b ON b.product_id = bd.prod_id
  SET bd.batch_id = b.id
  WHERE bd.batch_id IS NULL;

UPDATE prod_quotation_details qd
  JOIN prod_batch b ON b.product_id = qd.prod_id
  SET qd.batch_id = b.id
  WHERE qd.batch_id IS NULL;

UPDATE prod_purchase_details pd
  JOIN prod_batch b ON b.product_id = pd.prods_id
  SET pd.batch_id = b.id
  WHERE pd.batch_id IS NULL;

UPDATE prod_purchase_return_details rd
  JOIN prod_batch b ON b.product_id = rd.product_id
  SET rd.batch_id = b.id
  WHERE rd.batch_id IS NULL;
