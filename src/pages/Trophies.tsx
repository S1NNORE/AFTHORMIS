import { useStore, pickData } from '../store'
import { Icon } from '../components/icons'
import { Bar, Ring } from '../components/ui'
import { ACHIEVEMENTS, tierColor, devLevel } from '../derived'
import { fmtDate } from '../util'

export default function Trophies() {
  const s = useStore()
  const d = pickData(s)
  const got = ACHIEVEMENTS.filter(a => s.achievements[a.id])
  const lvl = devLevel(d)
  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Achievements</div><div className="h1" style={{ marginTop: 6 }}>Достижения</div></div>
      </div>
      <div className="panel gothic row wrap" style={{ gap: 28, padding: 24, marginBottom: 18 }}>
        <Ring v={lvl.progress * 100} size={110} stroke={8}><div className="stat-num">{lvl.lvl}</div><div className="eyebrow" style={{ fontSize: 9 }}>уровень</div></Ring>
        <div className="grow">
          <div className="h2">Уровень разработчика</div>
          <div className="mute" style={{ marginTop: 6, fontSize: 13 }}>Растёт от часов работы, закрытых задач, записей в журнале, скриншотов и достижений.</div>
          <Bar v={(got.length / ACHIEVEMENTS.length) * 100} style={{ marginTop: 14 }} />
          <div className="row between mute2" style={{ fontSize: 12, marginTop: 6 }}><span>Открыто {got.length} из {ACHIEVEMENTS.length}</span><span>{lvl.xp} XP</span></div>
        </div>
      </div>
      <div className="grid g3">
        {ACHIEVEMENTS.slice().sort((a, b) => (s.achievements[b.id] ? 1 : 0) - (s.achievements[a.id] ? 1 : 0)).map(a => {
          const at = s.achievements[a.id]
          const c = tierColor[a.tier]
          return (
            <div key={a.id} className={`ach${at ? '' : ' locked'}`} style={at ? { borderColor: c + '55', background: `linear-gradient(90deg, ${c}14, rgba(13,17,32,.6) 60%)` } : undefined}>
              <div className="ach-ico" style={{ borderColor: c, color: c, boxShadow: at ? `0 0 16px ${c}55` : 'none' }}><Icon name={a.icon} size={19} /></div>
              <div className="grow">
                <div style={{ fontWeight: 700 }}>{a.title}</div>
                <div className="mute" style={{ fontSize: 12.5 }}>{a.text}</div>
                {at && <div style={{ fontSize: 11, color: c, marginTop: 2 }}>получено {fmtDate(at)}</div>}
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}
