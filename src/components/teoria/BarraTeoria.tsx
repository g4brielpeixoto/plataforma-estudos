import { BarraProgresso } from '@/components/ui'
import { corProgresso, type ProgressoTeoria } from '@/lib/teoria'
import { cn, formatarDuracao } from '@/lib/utils'

/** Barra de progresso da Teoria: vermelho quando falta muito, amarelo na metade, verde perto de concluir */
export function BarraTeoria({
  progresso,
  rotulo,
  className,
  comTempo = true,
  grossa,
}: {
  progresso: ProgressoTeoria
  rotulo: string
  className?: string
  comTempo?: boolean
  grossa?: boolean
}) {
  const { pct, total, assistidas, segundosTotal, segundosAssistidos } = progresso
  return (
    <div className={cn('min-w-0', className)}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        <span className="numeros text-tinta-suave">
          {total === 0 ? 'Sem partes ainda' : `${assistidas} de ${total} ${total === 1 ? 'parte' : 'partes'}`}
          {comTempo && segundosTotal > 0 && ` · ${formatarDuracao(segundosAssistidos)} de ${formatarDuracao(segundosTotal)}`}
        </span>
        <span className="numeros font-semibold text-tinta">{pct === null ? '—' : `${pct}%`}</span>
      </div>
      <BarraProgresso valor={pct} cor={corProgresso(pct)} rotulo={rotulo} className={grossa ? 'h-3' : undefined} />
    </div>
  )
}
