create or replace function public.validar_fefo_movimento_estoque()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lote_fefo uuid;
begin
  if
    new.tipo <> 'saida'
    or new.lote_id is null
  then
    return new;
  end if;

  -- Localiza o lote válido com vencimento mais próximo.
  select lote.id
  into v_lote_fefo
  from public.lotes as lote
  where lote.empresa_id = new.empresa_id
    and lote.produto_id = new.produto_id
    and lote.local_id = new.local_id
    and (
      lote.quantidade_disponivel > 0
      or lote.id = new.lote_id
    )
    and (
      lote.validade is null
      or lote.validade >= current_date
    )
  order by
    lote.validade asc nulls last,
    lote.criado_em asc,
    lote.id asc
  limit 1;

  if v_lote_fefo is null then
    raise exception 'Nenhum lote válido disponível';
  end if;

  if new.lote_id <> v_lote_fefo then
    raise exception 'Selecione o lote com vencimento mais próximo conforme FEFO';
  end if;

  return new;
end;
$$;

revoke all
on function public.validar_fefo_movimento_estoque()
from public;

create trigger movimentos_validar_fefo
before insert on public.movimentos_estoque
for each row
execute function public.validar_fefo_movimento_estoque();