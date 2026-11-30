-- Hulpfuncties alleen voor ingelogde gebruikers.
-- In Postgres mag PUBLIC standaard elke functie uitvoeren; intrekken bij anon alleen is dus niet genoeg.
revoke execute on function current_member_id(), has_course_access(text), lesson_course_id(uuid), is_admin()
  from public, anon;
grant execute on function current_member_id(), has_course_access(text), lesson_course_id(uuid), is_admin()
  to authenticated, service_role;
