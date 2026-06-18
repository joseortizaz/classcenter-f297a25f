GRANT EXECUTE ON FUNCTION public.current_user_tenant() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_teacher_of_class(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_enrolled_in_class(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_parent_of(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.parent_has_student_in_class(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.class_of_assignment(uuid) TO authenticated;