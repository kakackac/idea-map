import { PRESETS, TYPES } from '../model/templates'
import type { Preset } from '../model/types'
import { Modal } from './Modal'

/** Pick a starting shape for a new table or chart. */
export function PresetDialog({ kind, onPick, onClose }: { kind: 'table' | 'chart'; onPick: (p: Preset['x']) => void; onClose: () => void }) {
  return (
    <Modal title={TYPES[kind].name + ' 고르기'} onClose={onClose}>
      <div className="pickl">
        {PRESETS[kind].map((p) => (
          <button key={p.n} type="button" onClick={() => onPick(p.x)}>
            <b>{p.n}</b>
            <small>{p.d}</small>
          </button>
        ))}
      </div>
      <div className="row">
        <button type="button" onClick={onClose}>취소</button>
      </div>
    </Modal>
  )
}
