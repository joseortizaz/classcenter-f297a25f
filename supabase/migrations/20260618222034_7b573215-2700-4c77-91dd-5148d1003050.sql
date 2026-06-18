
-- Revoke EXECUTE from anon and authenticated on trigger/notification helpers
REVOKE EXECUTE ON FUNCTION public.trg_notify_announcement() FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.trg_notify_message() FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.trg_notify_payment() FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.trg_notify_grade() FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.trg_notify_assignment() FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.trg_notify_invoice() FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public._notify(uuid, uuid, text, text, text, text) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM anon, authenticated, PUBLIC;

-- Revoke EXECUTE on RLS-only helpers from anon and authenticated
REVOKE EXECUTE ON FUNCTION public.is_teacher_of_class(uuid, uuid) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_enrolled_in_class(uuid, uuid) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_parent_of(uuid, uuid) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.parent_has_student_in_class(uuid, uuid) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.class_of_assignment(uuid) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.current_user_tenant() FROM anon, PUBLIC;

-- Role-check helpers: keep authenticated (app calls them via RPC), revoke anon
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, uuid, public.app_role) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_super_admin(uuid) FROM anon, PUBLIC;
