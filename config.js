/**
 * Konfigurasi Supabase untuk Brankas Dokumen Keluarga
 *
 * Isi SUPABASE_URL dan SUPABASE_ANON_KEY dengan kredensial dari:
 * Supabase Dashboard -> Project Settings -> API
 *
 * Catatan Keamanan:
 * - Anon key AMAN digunakan di frontend selama RLS (Row Level Security)
 *   dari file schema.sql sudah diaktifkan di database dan storage.
 * - JANGAN PERNAH menaruh SERVICE_ROLE_KEY di file ini!
 */
window.BRANKAS_CONFIG = {
    SUPABASE_URL: 'https://fokngdsqludvdxiqzkcr.supabase.co',
    SUPABASE_ANON_KEY: 'sb_publishable_RECObXLcRLMTF_nU_UeINQ_fPj1ijye',
    STORAGE_BUCKET: 'family-documents',
    // Durasi masa berlaku Signed URL (dalam detik). Semakin singkat semakin aman.
    SIGNED_URL_EXPIRES_IN: 120,
    // Batas ukuran file upload (dalam byte)
    MAX_IMAGE_SIZE_BYTES: 10 * 1024 * 1024, // 10 MB
    MAX_PDF_SIZE_BYTES: 15 * 1024 * 1024,   // 15 MB
};
