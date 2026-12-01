-- Convites com relação na hierarquia: "abaixo de mim" (quem entra passa a ter o convidante como gestor)
-- e "meu gestor" (quem entra passa a ser o gestor do convidante). Uso único, 7 dias.
alter table public.org_invites add column relacao text check (relacao in ('abaixo','acima'));
alter table public.org_invites add column usado_por uuid;

-- verdadeiro se "a" está acima de "b" na cadeia de gestores da equipe "o"
create function public.acima_de(o uuid, a uuid, b uuid) returns boolean language sql stable security definer set search_path = '' as $$
  with recursive cadeia as (
    select user_id, gestor_id, 1 as n from public.org_members where org_id = o and user_id = b
    union
    select m.user_id, m.gestor_id, c.n + 1 from public.org_members m join cadeia c on m.org_id = o and m.user_id = c.gestor_id where c.n < 50
  )
  select exists(select 1 from cadeia where gestor_id = a)
$$;
revoke execute on function public.acima_de(uuid,uuid,uuid) from public, anon;

drop policy invites_select on public.org_invites;
drop policy invites_insert on public.org_invites;
drop policy invites_update on public.org_invites;
create policy invites_select on public.org_invites for select to authenticated using (public.sou_dono(org_id) or created_by = (select auth.uid()));
create policy invites_insert on public.org_invites for insert to authenticated with check (
  created_by = (select auth.uid()) and usado_por is null
  and (public.sou_dono(org_id) or (public.sou_membro(org_id) and relacao is not null))
);
create policy invites_update on public.org_invites for update to authenticated
  using (public.sou_dono(org_id) or created_by = (select auth.uid()))
  with check (public.sou_dono(org_id) or created_by = (select auth.uid()));

drop function public.info_convite(text);
create function public.info_convite(p_code text) returns table(org_id uuid, nome text, tipo text, relacao text, convidante text) language sql stable security definer set search_path = '' as $$
  select o.id, o.nome, o.tipo, i.relacao, coalesce(nullif(m.nome,''), m.email, '')
  from public.org_invites i join public.orgs o on o.id = i.org_id
  left join public.org_members m on m.org_id = i.org_id and m.user_id = i.created_by
  where i.code = p_code and i.ativo and i.expires_at > now() and i.usado_por is null
    and (i.relacao is null or i.created_at > now() - interval '7 days')
$$;

create or replace function public.entrar_equipe(p_code text, p_nome text, p_email text, p_papel text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v public.org_invites%rowtype; eu uuid := (select auth.uid());
begin
  if eu is null then raise exception 'nao_autenticado'; end if;
  select * into v from public.org_invites i where i.code = p_code and i.ativo and i.expires_at > now() and i.usado_por is null for update;
  if v.code is null or (v.relacao is not null and v.created_at <= now() - interval '7 days') then raise exception 'convite_invalido'; end if;
  if v.relacao is not null and v.created_by = eu then raise exception 'proprio_convite'; end if;
  if v.relacao is not null and not exists(select 1 from public.org_members where org_id = v.org_id and user_id = v.created_by) then raise exception 'convite_invalido'; end if;
  insert into public.org_members(org_id, user_id, nome, email, papel)
  values (v.org_id, eu, left(coalesce(p_nome,''), 80), left(coalesce(p_email,''), 120), case when p_papel = 'rh' then 'rh' else 'lider' end)
  on conflict (org_id, user_id) do nothing;
  if v.relacao = 'abaixo' then
    if public.acima_de(v.org_id, eu, v.created_by) then raise exception 'ciclo'; end if;
    update public.org_members set gestor_id = v.created_by where org_id = v.org_id and user_id = eu;
  elsif v.relacao = 'acima' then
    if public.acima_de(v.org_id, v.created_by, eu) then raise exception 'ciclo'; end if;
    update public.org_members set gestor_id = eu where org_id = v.org_id and user_id = v.created_by;
  end if;
  if v.relacao is not null then update public.org_invites set usado_por = eu, ativo = false where code = v.code; end if;
  return v.org_id;
end $$;

revoke execute on function public.info_convite(text), public.entrar_equipe(text,text,text,text) from public, anon;
grant execute on function public.info_convite(text), public.entrar_equipe(text,text,text,text) to authenticated;

create or replace function public.definir_membro(p_org uuid, p_user uuid, p_papel text, p_gestor uuid, p_nome text, p_cargo text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (public.sou_dono(p_org) or p_user = (select auth.uid())) then raise exception 'sem_permissao'; end if;
  if p_gestor is not null and (p_gestor = p_user or not exists(select 1 from public.org_members where org_id = p_org and user_id = p_gestor)) then raise exception 'gestor_invalido'; end if;
  if p_gestor is not null and public.acima_de(p_org, p_user, p_gestor) then raise exception 'ciclo'; end if;
  update public.org_members set
    papel = case when p_papel in ('lider','rh') then p_papel else papel end,
    gestor_id = p_gestor,
    nome = coalesce(nullif(left(p_nome, 80), ''), nome),
    cargo = coalesce(left(p_cargo, 80), cargo)
  where org_id = p_org and user_id = p_user;
end $$;
