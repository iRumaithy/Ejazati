-- Execute as postgres; synthetic users and records exist only inside this rolled-back transaction.
begin;
do $$declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); e uuid:=gen_random_uuid(); r uuid:=gen_random_uuid();begin
 perform set_config('test.plan.a',a::text,true);
 perform set_config('test.plan.b',b::text,true);
 perform set_config('test.plan.d',d::text,true);
 perform set_config('test.plan.e',e::text,true);
 perform set_config('test.plan.r',r::text,true);
 insert into auth.users(id,email,raw_user_meta_data) values
 (a,'audit-'||a::text||'@accounts.spot.example',jsonb_build_object('app','spot','signup_flow','self_signup','username','audit'||substr(replace(a::text,'-',''),1,14),'display_name','Synthetic rollback A')),
 (b,'audit-'||b::text||'@accounts.spot.example',jsonb_build_object('app','spot','signup_flow','self_signup','username','audit'||substr(replace(b::text,'-',''),1,14),'display_name','Synthetic rollback B'));
end$$;
select set_config('request.jwt.claim.sub',current_setting('test.plan.a'),true);
set local role authenticated;
do $$declare denied boolean:=false; draft_id uuid:=current_setting('test.plan.d')::uuid;begin
 begin perform public.ejazati_approve_leave_plan(draft_id,now());exception when insufficient_privilege then denied:=true;end;
 if not denied then raise exception 'Nonmember may approve plans';end if;
 perform public.ejazati_join_app();
 insert into public.ejazati_leave_plans(id,user_id,title,start_date,end_date)
 values(draft_id,auth.uid(),'Synthetic test draft','2027-02-08','2027-02-09');
 if (select count(*) from public.ejazati_leaves where user_id=auth.uid())<>0 then raise exception 'A draft changed actual leaves';end if;
 if (select count(*) from public.ejazati_leave_plans where user_id=auth.uid())<>1 then raise exception 'Draft unavailable to owner';end if;
 perform set_config('test.plan.old_revision',(select updated_at::text from public.ejazati_leave_plans where id=draft_id),true);
 update public.ejazati_leave_plans set end_date='2027-02-10' where id=draft_id;
 if (select updated_at from public.ejazati_leave_plans where id=draft_id)=current_setting('test.plan.old_revision')::timestamptz then raise exception 'Revision failed to change';end if;
 begin
  perform public.ejazati_approve_leave_plan(draft_id,current_setting('test.plan.old_revision')::timestamptz);
  raise exception 'Stale approval succeeded';
 exception when raise_exception then if sqlerrm<>'EJAZATI_PLAN_CHANGED' then raise;end if;end;
 begin
  update public.ejazati_leave_plans set status='approved' where id=draft_id;
  raise exception 'Direct status mutation succeeded';
 exception when insufficient_privilege then null;end;
 insert into public.ejazati_leave_plans(id,user_id,start_date,end_date)
 values(current_setting('test.plan.r')::uuid,auth.uid(),'2027-03-08','2027-03-09');
 delete from public.ejazati_leave_plans where id=current_setting('test.plan.r')::uuid;
 if exists(select 1 from public.ejazati_leave_plans where id=current_setting('test.plan.r')::uuid) then raise exception 'Draft deletion failed';end if;
end$$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('test.plan.b'),true);
set local role authenticated;
do $$declare d uuid:=current_setting('test.plan.d')::uuid; n integer;begin
 perform public.ejazati_join_app();
 if exists(select 1 from public.ejazati_leave_plans where id=d) then raise exception 'Foreign draft leaked';end if;
 update public.ejazati_leave_plans set title='Should not write' where id=d;
 get diagnostics n=row_count;if n<>0 then raise exception 'Foreign draft modified';end if;
 delete from public.ejazati_leave_plans where id=d;
 get diagnostics n=row_count;if n<>0 then raise exception 'Foreign draft deleted';end if;
 begin
  perform public.ejazati_approve_leave_plan(d,now());
  raise exception 'Foreign draft approved';
 exception when raise_exception then if sqlerrm<>'EJAZATI_PLAN_NOT_FOUND' then raise;end if;end;
end$$;
reset role;
select set_config('request.jwt.claim.sub',current_setting('test.plan.a'),true);
set local role authenticated;
do $$declare d uuid:=current_setting('test.plan.d')::uuid; e uuid:=current_setting('test.plan.e')::uuid; rev timestamptz; leave_id uuid; duplicate_id uuid; n integer;begin
 select updated_at into rev from public.ejazati_leave_plans where id=d;
 leave_id:=public.ejazati_approve_leave_plan(d,rev);
 duplicate_id:=public.ejazati_approve_leave_plan(d,rev);
 if leave_id is null or duplicate_id is distinct from leave_id then raise exception 'Approval not idempotent';end if;
 if (select count(*) from public.ejazati_leaves where user_id=auth.uid())<>1 then raise exception 'Approval did not create exactly one leave';end if;
 if not exists(select 1 from public.ejazati_leaves where id=leave_id and user_id=auth.uid() and start_date='2027-02-08' and end_date='2027-02-10' and title='Synthetic test draft') then raise exception 'Approved leave payload incorrect';end if;
 if not exists(select 1 from public.ejazati_leave_plans where id=d and status='approved' and approved_leave_id=leave_id) then raise exception 'Approval not recorded';end if;
 update public.ejazati_leave_plans set title='Should not edit approved' where id=d;
 get diagnostics n=row_count;if n<>0 then raise exception 'Approved draft modified';end if;
 delete from public.ejazati_leave_plans where id=d;
 get diagnostics n=row_count;if n<>0 then raise exception 'Approved draft deleted';end if;
 insert into public.ejazati_leave_plans(id,user_id,start_date,end_date) values(e,auth.uid(),'2027-02-10','2027-02-12');
 select updated_at into rev from public.ejazati_leave_plans where id=e;
 begin
  perform public.ejazati_approve_leave_plan(e,rev);
  raise exception 'Overlap accepted';
 exception when raise_exception then if sqlerrm<>'EJAZATI_PLAN_OVERLAP' then raise;end if;end;
 if (select count(*) from public.ejazati_leaves where user_id=auth.uid())<>1 then raise exception 'Overlap inserted an actual leave';end if;
 if not exists(select 1 from public.ejazati_leave_plans where id=e and status='draft') then raise exception 'Overlap destroyed draft';end if;
end$$;
reset role;
-- Disabled members may not read drafts or approve.
update public.ejazati_profiles set status='disabled' where id=current_setting('test.plan.a')::uuid;
set local role authenticated;
do $$declare denied boolean:=false;begin
 if exists(select 1 from public.ejazati_leave_plans where id=current_setting('test.plan.d')::uuid) then raise exception 'Disabled member can read a plan';end if;
 begin perform public.ejazati_approve_leave_plan(current_setting('test.plan.e')::uuid,now());exception when insufficient_privilege then denied:=true;end;
 if not denied then raise exception 'Disabled member can approve';end if;
end$$;
reset role;
rollback;
select 'PASS: isolated drafts, revisions, explicit atomic/idempotent approval, overlap protection, disabled-user isolation; all synthetic writes rolled back' as result;
