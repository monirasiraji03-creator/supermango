-- Review in staging first. Enable SM_AW02_HEALTH only after RPC and dashboard checks.
DO $migration$
DECLARE original text; updated text;
BEGIN
 SELECT pg_get_functiondef(p.oid) INTO STRICT original FROM pg_proc p
 WHERE p.pronamespace='public'::regnamespace AND p.proname='sm_aw02_entry_v1';
 IF position('meta_no_optin' in original)>0 THEN RETURN; END IF;
 updated:=replace(original, $old$'capi_failed','page_request')$old$,
 $new$'capi_failed','page_request','meta_attempt','meta_no_optin','meta_pixel_disabled','meta_config_missing','meta_auth_error','meta_permission_error','meta_parameter_error','meta_unconfirmed')$new$);
 IF updated=original THEN RAISE EXCEPTION 'Unexpected stage allowlist'; END IF;
 EXECUTE updated;
END $migration$;
