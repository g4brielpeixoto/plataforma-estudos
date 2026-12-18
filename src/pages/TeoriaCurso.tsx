import { ArrowLeft, ChevronsDownUp, ChevronsUpDown, ListPlus, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { AulaTeoria } from '@/components/teoria/AulaTeoria'
import { BarraTeoria } from '@/components/teoria/BarraTeoria'
import { CursoDialog } from '@/components/teoria/CursoDialog'
import { ImportarAulasDialog } from '@/components/teoria/ImportarAulasDialog'
import { Botao, Confirmar, Carregando, Entrada, Painel, Vazio } from '@/components/ui'
import { useDisciplinas, useExcluirCurso, useSalvarAula, useTeoriaAulas, useTeoriaCursos, useTeoriaPartes } from '@/hooks/dados'
import { progressoDe } from '@/lib/teoria'
import { mensagemErro } from '@/lib/utils'

/** Um curso da Teoria: progresso geral e as aulas com suas partes */
export function TeoriaCurso() {
  const { id = '' } = useParams()
  const navegar = useNavigate()
  const cursos = useTeoriaCursos()
  const aulas = useTeoriaAulas()
  const partes = useTeoriaPartes()
  const { data: disciplinas = [] } = useDisciplinas()
  const salvarAula = useSalvarAula()
  const excluir = useExcluirCurso()

  const [editando, setEditando] = useState(false)
  const [excluindo, setExcluindo] = useState(false)
  const [importando, setImportando] = useState(false)
  const [novaAula, setNovaAula] = useState('')
  // aulas que a pessoa abriu ou fechou à mão; as outras abrem sozinhas enquanto falta assistir
  const [manual, setManual] = useState<Record<string, boolean>>({})

  const curso = cursos.data?.find((c) => c.id === id)
  const aulasDoCurso = useMemo(() => (aulas.data ?? []).filter((a) => a.curso_id === id), [aulas.data, id])
  const partesPorAula = useMemo(() => {
    const m = new Map<string, NonNullable<typeof partes.data>>()
    for (const p of partes.data ?? []) m.set(p.aula_id, [...(m.get(p.aula_id) ?? []), p])
    return m
  }, [partes.data])
  const todasPartes = useMemo(() => aulasDoCurso.flatMap((a) => partesPorAula.get(a.id) ?? []), [aulasDoCurso, partesPorAula])
  const progresso = progressoDe(todasPartes)

  if (cursos.isLoading || aulas.isLoading || partes.isLoading) return <Carregando />
  if (cursos.error || aulas.error || partes.error) {
    return <p className="rounded-xl bg-ruim-fundo p-4 text-ruim">Não deu para carregar o curso. {mensagemErro(cursos.error ?? aulas.error ?? partes.error)} Recarregue a página.</p>
  }
  if (!curso) {
    return (
      <Painel>
        <Vazio titulo="Curso não encontrado" texto="Ele pode ter sido excluído." acao={<Link to="/teoria" className="font-medium text-primaria-forte underline">Voltar para Teoria</Link>} />
      </Painel>
    )
  }

  const disciplina = disciplinas.find((d) => d.id === curso.disciplina_id)
  const proximaOrdem = aulasDoCurso.reduce((m, a) => Math.max(m, a.ordem + 1), 0)
  const estaAberta = (aulaId: string) => {
    if (aulaId in manual) return manual[aulaId]
    const p = progressoDe(partesPorAula.get(aulaId) ?? [])
    return p.pct !== 100
  }
  const definirTodas = (aberta: boolean) => setManual(Object.fromEntries(aulasDoCurso.map((a) => [a.id, aberta])))

  const adicionarAula = async (e: FormEvent) => {
    e.preventDefault()
    if (!novaAula.trim()) return
    try {
      await salvarAula.mutateAsync({ curso_id: curso.id, nome: novaAula, ordem: proximaOrdem })
      setNovaAula('')
    } catch (err) {
      toast.error(mensagemErro(err))
    }
  }

  return (
    <div>
      <Link to="/teoria" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-tinta-suave hover:text-tinta">
        <ArrowLeft className="size-4" aria-hidden /> Teoria
      </Link>

      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[1.85rem] leading-tight font-medium tracking-[-0.01em] text-tinta">{curso.nome}</h1>
          {disciplina && (
            <p className="mt-1 inline-flex items-center gap-2 text-tinta-suave">
              <span className="size-2.5 rounded-full" style={{ background: disciplina.cor }} aria-hidden />
              {disciplina.nome}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Botao variante="secundario" onClick={() => setEditando(true)}>
            <Pencil className="size-4" aria-hidden /> Editar
          </Botao>
          <Botao variante="secundario" onClick={() => setExcluindo(true)}>
            <Trash2 className="size-4" aria-hidden /> Excluir
          </Botao>
        </div>
      </header>

      <Painel className="mb-5 p-5">
        <BarraTeoria progresso={progresso} rotulo={`Progresso do curso ${curso.nome}`} grossa />
      </Painel>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-medium text-tinta">Aulas</h2>
        <div className="flex flex-wrap gap-2">
          {aulasDoCurso.length > 0 && (
            <>
              <Botao variante="fantasma" tamanho="sm" onClick={() => definirTodas(true)}>
                <ChevronsUpDown className="size-4" aria-hidden /> Expandir todas
              </Botao>
              <Botao variante="fantasma" tamanho="sm" onClick={() => definirTodas(false)}>
                <ChevronsDownUp className="size-4" aria-hidden /> Recolher todas
              </Botao>
            </>
          )}
          <Botao variante="secundario" tamanho="sm" onClick={() => setImportando(true)}>
            <ListPlus className="size-4" aria-hidden /> Importar em lote
          </Botao>
        </div>
      </div>

      {aulasDoCurso.length === 0 ? (
        <Painel>
          <Vazio
            titulo="Nenhuma aula ainda"
            texto="Adicione as aulas uma a uma ou cole a lista inteira do curso de uma vez."
            acao={
              <Botao onClick={() => setImportando(true)}>
                <ListPlus className="size-4" aria-hidden /> Importar em lote
              </Botao>
            }
          />
        </Painel>
      ) : (
        <div className="space-y-3">
          {aulasDoCurso.map((a) => (
            <AulaTeoria
              key={a.id}
              aula={a}
              partes={partesPorAula.get(a.id) ?? []}
              aberta={estaAberta(a.id)}
              aoAlternar={() => setManual((m) => ({ ...m, [a.id]: !estaAberta(a.id) }))}
            />
          ))}
        </div>
      )}

      <form onSubmit={adicionarAula} className="mt-4 flex max-w-xl gap-2">
        <Entrada value={novaAula} onChange={(e) => setNovaAula(e.target.value)} maxLength={200} placeholder="Nova aula (ex.: Aula 3 — Jornada de trabalho)" aria-label="Nova aula" />
        <Botao type="submit" variante="secundario" disabled={!novaAula.trim()} carregando={salvarAula.isPending}>
          <Plus className="size-4" aria-hidden /> Adicionar aula
        </Botao>
      </form>

      <CursoDialog aberto={editando} aoMudar={setEditando} editando={curso} proximaOrdem={curso.ordem} />
      <ImportarAulasDialog aberto={importando} aoMudar={setImportando} cursoId={curso.id} ordemInicial={proximaOrdem} />
      <Confirmar
        aberto={excluindo}
        aoMudar={setExcluindo}
        titulo="Excluir curso"
        texto={`Excluir "${curso.nome}" com ${aulasDoCurso.length} ${aulasDoCurso.length === 1 ? 'aula' : 'aulas'} e ${progresso.total} partes? Não dá para desfazer.`}
        textoBotao="Excluir curso"
        carregando={excluir.isPending}
        aoConfirmar={() =>
          excluir.mutate(curso.id, {
            onSuccess: () => {
              toast.success('Curso excluído.')
              navegar('/teoria', { replace: true })
            },
            onError: (e) => toast.error(mensagemErro(e)),
          })
        }
      />
    </div>
  )
}
