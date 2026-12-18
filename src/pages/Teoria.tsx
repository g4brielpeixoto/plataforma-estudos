import { GraduationCap, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { BarraTeoria } from '@/components/teoria/BarraTeoria'
import { CursoDialog } from '@/components/teoria/CursoDialog'
import { Botao, CabecalhoPagina, Carregando, Painel, Vazio } from '@/components/ui'
import { useDisciplinas, useTeoriaAulas, useTeoriaCursos, useTeoriaModulos, useTeoriaPartes } from '@/hooks/dados'
import { progressoDe } from '@/lib/teoria'
import { mensagemErro } from '@/lib/utils'

/** Teoria: os cursos de videoaula e o quanto falta assistir de cada um */
export function Teoria() {
  const cursos = useTeoriaCursos()
  const modulosQ = useTeoriaModulos()
  const aulas = useTeoriaAulas()
  const partes = useTeoriaPartes()
  const { data: disciplinas = [] } = useDisciplinas()
  const [criando, setCriando] = useState(false)

  const resumos = useMemo(() => {
    const aulaDoCurso = new Map((aulas.data ?? []).map((a) => [a.id, a.curso_id]))
    const porCurso = new Map<string, NonNullable<typeof partes.data>>()
    for (const p of partes.data ?? []) {
      const c = aulaDoCurso.get(p.aula_id)
      if (c) porCurso.set(c, [...(porCurso.get(c) ?? []), p])
    }
    const nAulas = new Map<string, number>()
    for (const a of aulas.data ?? []) nAulas.set(a.curso_id, (nAulas.get(a.curso_id) ?? 0) + 1)
    const nModulos = new Map<string, number>()
    for (const m of modulosQ.data ?? []) nModulos.set(m.curso_id, (nModulos.get(m.curso_id) ?? 0) + 1)
    return { porCurso, nAulas, nModulos }
  }, [aulas.data, modulosQ.data, partes.data])

  if (cursos.isLoading || modulosQ.isLoading || aulas.isLoading || partes.isLoading) return <Carregando />
  if (cursos.error || modulosQ.error || aulas.error || partes.error) {
    return <p className="rounded-xl bg-ruim-fundo p-4 text-ruim">Não deu para carregar a Teoria. {mensagemErro(cursos.error ?? modulosQ.error ?? aulas.error ?? partes.error)} Recarregue a página.</p>
  }

  const lista = cursos.data ?? []
  const proximaOrdem = lista.reduce((m, c) => Math.max(m, c.ordem + 1), 0)

  return (
    <div>
      <CabecalhoPagina
        titulo="Teoria"
        subtitulo="Seus cursos de videoaula, aula por aula."
        acoes={
          <Botao onClick={() => setCriando(true)}>
            <Plus className="size-4" aria-hidden /> Novo curso
          </Botao>
        }
      />

      {lista.length === 0 ? (
        <Painel>
          <Vazio
            icone={<GraduationCap className="size-9" />}
            titulo="Nenhum curso ainda"
            texto="Cadastre um curso, coloque as aulas e as partes (2.1, 2.2…) e marque cada uma que assistir. A barra muda de cor conforme você avança."
            acao={
              <Botao onClick={() => setCriando(true)}>
                <Plus className="size-4" aria-hidden /> Novo curso
              </Botao>
            }
          />
        </Painel>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 3xl:grid-cols-3">
          {lista.map((c) => {
            const progresso = progressoDe(resumos.porCurso.get(c.id) ?? [])
            const disciplina = disciplinas.find((d) => d.id === c.disciplina_id)
            const n = resumos.nAulas.get(c.id) ?? 0
            const nm = resumos.nModulos.get(c.id) ?? 0
            return (
              <li key={c.id}>
                <Link
                  to={`/teoria/${c.id}`}
                  className="block h-full rounded-2xl border border-linha/70 bg-superficie p-5 transition-colors hover:bg-nevoa/40 focus-visible:outline-2 focus-visible:outline-primaria"
                >
                  <h2 className="font-medium text-tinta">{c.nome}</h2>
                  <p className="mt-0.5 mb-4 flex items-center gap-2 text-sm text-tinta-suave">
                    {disciplina && <span className="size-2.5 rounded-full" style={{ background: disciplina.cor }} aria-hidden />}
                    {disciplina ? `${disciplina.nome} · ` : ''}
                    {nm > 0 ? `${nm} ${nm === 1 ? 'módulo' : 'módulos'} · ` : ''}
                    {n} {n === 1 ? 'aula' : 'aulas'}
                  </p>
                  <BarraTeoria progresso={progresso} rotulo={`Progresso de ${c.nome}`} />
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      <CursoDialog aberto={criando} aoMudar={setCriando} proximaOrdem={proximaOrdem} />
    </div>
  )
}
