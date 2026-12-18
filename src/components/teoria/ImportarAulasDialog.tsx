import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { AreaTexto, Botao, Dialogo } from '@/components/ui'
import { useImportarAulas } from '@/hooks/dados'
import { analisarCurso } from '@/lib/teoria'
import { mensagemErro } from '@/lib/utils'

const EXEMPLO = `# Módulo 1
## Aula 1 - Princípios
1.1 Introdução | 25:30
1.2 Princípios do Direito do Trabalho | 40:10
## Aula 2 - Contrato de trabalho
2.1 Conceito e requisitos | 32:00
2.2 Sujeitos do contrato
# Módulo 2
## Aula 1 - Jornada
1.1 Duração do trabalho (18:45)`

/** Cola a lista do curso: # módulo, ## aula e as linhas de baixo são as partes (sem módulos, # já é a aula) */
export function ImportarAulasDialog({
  aberto,
  aoMudar,
  cursoId,
  ordemAula,
  ordemModulo,
}: {
  aberto: boolean
  aoMudar: (aberto: boolean) => void
  cursoId: string
  ordemAula: number
  ordemModulo: number
}) {
  const [texto, setTexto] = useState('')
  const importar = useImportarAulas()
  const modulos = useMemo(() => analisarCurso(texto), [texto])
  const nModulos = modulos.filter((m) => m.nome !== null).length
  const nAulas = modulos.reduce((s, m) => s + m.aulas.length, 0)
  const totalPartes = modulos.reduce((s, m) => s + m.aulas.reduce((t, a) => t + a.partes.length, 0), 0)
  const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

  const enviar = async () => {
    try {
      await importar.mutateAsync({ curso_id: cursoId, modulos, ordemAula, ordemModulo })
      toast.success(`${nModulos ? `${plural(nModulos, 'módulo', 'módulos')}, ` : ''}${plural(nAulas, 'aula', 'aulas')} e ${plural(totalPartes, 'parte', 'partes')} adicionadas.`)
      setTexto('')
      aoMudar(false)
    } catch (e) {
      toast.error(`Não deu para importar. ${mensagemErro(e)}`)
    }
  }

  return (
    <Dialogo
      aberto={aberto}
      aoMudar={aoMudar}
      titulo="Importar aulas"
      descricao="# é o módulo, ## é a aula e as linhas de baixo são as partes. Sem módulos, # já é a aula. A duração no fim é opcional (25:30, 1:02:30 ou 25min)."
      largura="max-w-2xl"
    >
      <AreaTexto
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        rows={10}
        placeholder={EXEMPLO}
        aria-label="Lista de aulas e partes"
        className="font-mono text-sm"
      />
      <p className="mt-3 text-sm text-tinta-suave" aria-live="polite">
        {nAulas === 0
          ? 'Cole a lista para ver a prévia.'
          : `${nModulos ? `${plural(nModulos, 'módulo', 'módulos')} · ` : ''}${plural(nAulas, 'aula', 'aulas')} · ${plural(totalPartes, 'parte', 'partes')}`}
      </p>
      {nAulas > 0 && (
        <ul className="mt-2 max-h-44 space-y-1.5 overflow-y-auto text-sm text-tinta-suave">
          {modulos.map((m, i) => (
            <li key={i}>
              <span className="font-medium text-tinta">{m.nome ?? 'Sem módulo'}</span> — {plural(m.aulas.length, 'aula', 'aulas')}
              <ul className="mt-0.5 ml-4 space-y-0.5">
                {m.aulas.map((a, j) => (
                  <li key={j}>
                    {a.nome} · {plural(a.partes.length, 'parte', 'partes')}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <Botao variante="secundario" onClick={() => aoMudar(false)}>
          Cancelar
        </Botao>
        <Botao onClick={enviar} disabled={nAulas === 0} carregando={importar.isPending}>
          Importar
        </Botao>
      </div>
    </Dialogo>
  )
}
