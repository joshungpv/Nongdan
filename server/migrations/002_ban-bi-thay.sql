-- Hai máy sửa cùng chỗ: nhớ bản nào vừa bị thay (rev của bản đó), để máy đã gửi bản ấy được báo khi kéo về.
ALTER TABLE records ADD COLUMN IF NOT EXISTS replaced_rev bigint;
