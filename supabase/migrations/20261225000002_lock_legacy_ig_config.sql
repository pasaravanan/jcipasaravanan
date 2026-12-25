-- Lock down legacy instagram_embeds config row (display_order = -10) so tokens can never be read publicly
update public.instagram_embeds
set is_active = false
where display_order = -10;

drop policy if exists "Public can view active instagram embeds" on public.instagram_embeds;

create policy "Public can view active instagram embeds"
on public.instagram_embeds for select to anon, authenticated
using (
  (is_active = true and display_order >= 0)
  or public.has_role(auth.uid(), 'admin'::public.app_role)
);
