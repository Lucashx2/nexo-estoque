create or replace function public.atualizar_politica_por_movimento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.calcular_politica_produto(
    new.produto_id,
    new.empresa_id
  );

  return new;
end;
$$;

create trigger movimentos_recalcular_politica
after insert
on public.movimentos_estoque
for each row
when (
  new.tipo in (
    'saida',
    'devolucao_cliente'
  )
)
execute function public.atualizar_politica_por_movimento();

revoke all
on function public.atualizar_politica_por_movimento()
from public;
