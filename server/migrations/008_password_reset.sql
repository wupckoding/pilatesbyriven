-- Recuperar la contraseña por correo: los códigos de 6 dígitos ahora tienen un propósito.

alter table email_codes add column purpose text not null default 'verify'
  check (purpose in ('verify', 'reset'));

drop index email_codes_user_idx;
create index email_codes_user_idx on email_codes (user_id, purpose, created_at desc);
