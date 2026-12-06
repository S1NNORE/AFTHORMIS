import { useStore } from '../store'
import { SECTIONS, goTo } from '../nav'
import { Icon } from '../components/icons'
import { dayKey } from '../util'

export default function SectionsPage() {
  const s = useStore()
  const k = dayKey()
  const info: Record<string, string> = {
    work: `${s.tasks.filter(t => t.status !== 'done').length} открытых задач`,
    fun: `${s.titles.filter(t => t.status === 'active').length} сейчас идёт · ${s.titles.length} в библиотеке`,
    mind: s.journal.some(j => j.date === k) ? 'Запись за сегодня есть ✓' : 'Сегодня ещё не писал',
    refs: `${s.refs.filter(r => r.status === 'todo').length} посмотреть`,
    skills: `${s.skills.length} навыков · ${s.learning.filter(l => !l.done).length} в обучении`,
    fixes: `${s.issues.filter(i => i.status === 'open' || i.status === 'progress').length} открыто · ${s.issues.filter(i => i.kind === 'bug' && i.status === 'open').length} багов`,
    body: `${s.workouts.filter(w => w.date === k).length ? 'Тренировка сегодня ✓' : 'Сегодня без тренировки'} · ${Math.round(s.meals.filter(m => m.date === k).reduce((a, m) => a + m.kcal, 0))} ккал`,
  }
  return (
    <>
      <div className="page-head"><div><div className="eyebrow">AFTHORMIS</div><div className="h1" style={{ marginTop: 6 }}>Разделы</div></div></div>
      <div className="grid g3">
        {SECTIONS.map(x => (
          <div key={x.id} className="panel" style={{ cursor: 'pointer', borderColor: x.color + '44', background: `radial-gradient(circle at 100% 0%, ${x.color}22, transparent 60%), linear-gradient(180deg, var(--panel-a), var(--panel-b))` }} onClick={() => { s.setSettings({ mode: x.id as any }); goTo(s.go, x.home) }}>
            <Icon name={x.icon} size={28} color={x.color} />
            <div className="h3" style={{ fontSize: 18, marginTop: 12 }}>{x.label}</div>
            <div className="mute" style={{ fontSize: 13, marginTop: 4 }}>{info[x.id]}</div>
          </div>
        ))}
        <div className="panel" style={{ cursor: 'pointer' }} onClick={() => s.go('profile')}><Icon name="UserCheck" size={28} className="gold" /><div className="h3" style={{ fontSize: 18, marginTop: 12 }}>Профиль и ИИ</div><div className="mute" style={{ fontSize: 13, marginTop: 4 }}>Данные о себе, соцсети, подключение ИИ</div></div>
        <div className="panel" style={{ cursor: 'pointer' }} onClick={() => s.go('settings')}><Icon name="Cpu" size={28} className="gold" /><div className="h3" style={{ fontSize: 18, marginTop: 12 }}>Настройки</div><div className="mute" style={{ fontSize: 13, marginTop: 4 }}>Оформление, приватность, устройства, обновления</div></div>
      </div>
    </>
  )
}
