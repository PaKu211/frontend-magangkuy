-- Only for a new Supabase staging project. Use the Storage API for object operations.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('magangkuy-private','magangkuy-private',false,5242880,ARRAY['application/pdf']);
