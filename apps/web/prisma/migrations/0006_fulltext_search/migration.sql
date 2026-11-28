-- Phase 5 full-text search: pg_trgm powers similarity() ranking and
-- the % (similarity) operator used by the catalog repository, which
-- makes Persian search typo- and partial-tolerant. The GIN trigram
-- indexes keep those lookups fast as the catalog grows.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX "Product_title_trgm_idx" ON "Product" USING gin ("title" gin_trgm_ops);
CREATE INDEX "Product_title_description_trgm_idx" ON "Product" USING gin (("title" || ' ' || "description") gin_trgm_ops);
CREATE INDEX "VendorProfile_shopName_trgm_idx" ON "VendorProfile" USING gin ("shopName" gin_trgm_ops);
