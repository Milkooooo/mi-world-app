// 人物头像：有参考图就用参考图，没有就用名字首字（底色由编号算出来，同一个人永远同一个颜色）。
import { monogram } from '../lib/derive';
import { useCover } from '../lib/covers';
import { cardIndex } from '../lib/indexes';
import { useMi } from '../store';
import { hueOf } from './Monogram';

export function Portrait({ id, name, size }: { id?: string; name: string; size: 's' | 'm' | 'l' | 'full' }) {
  const a = useMi((s) => s.archive);
  useMi((s) => s.photoRev);
  const src = useCover(a?.ownerId || '', id ? cardIndex(a).cover.get(id) : undefined);
  return (
    <span className={'face face-' + size} style={{ ['--hue' as string]: hueOf(id || name) }} aria-hidden="true">
      <b>{monogram(name)}</b>
      {src && <img src={src} alt="" draggable={false} decoding="async" />}
      {(size === 'l' || size === 'full') && <i className="foil" />}
    </span>
  );
}
