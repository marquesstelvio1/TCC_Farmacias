-- Garantir que o bucket "produtos" está configurado como público para leitura de imagens do catálogo
-- e restrito a imagens até 5MB
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'produtos',
  'produtos',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

DROP POLICY IF EXISTS produtos_bucket_public_read ON storage.objects;
CREATE POLICY produtos_bucket_public_read
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'produtos');

DROP POLICY IF EXISTS produtos_bucket_upload ON storage.objects;
CREATE POLICY produtos_bucket_upload
  ON storage.objects
  FOR INSERT
  WITH CHECK (bucket_id = 'produtos');

DROP POLICY IF EXISTS produtos_bucket_update ON storage.objects;
CREATE POLICY produtos_bucket_update
  ON storage.objects
  FOR UPDATE
  USING (bucket_id = 'produtos')
  WITH CHECK (bucket_id = 'produtos');

DROP POLICY IF EXISTS produtos_bucket_delete ON storage.objects;
CREATE POLICY produtos_bucket_delete
  ON storage.objects
  FOR DELETE
  USING (bucket_id = 'produtos');
