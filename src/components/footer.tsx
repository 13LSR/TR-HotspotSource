export function Footer() {
  return (
    <>
      <a href={Homepage} target="_blank" rel="noreferrer">源代码</a>
      <a href={`${Homepage}/blob/main/LICENSE`} target="_blank" rel="noreferrer">AGPL-3.0</a>
      <span>
        <span>TR-HotspotSource © 2026 </span>
        <a href={Author.url} target="_blank" rel="noreferrer">{Author.name}</a>
      </span>
      <span>
        <span>基于 </span>
        <a href="https://github.com/ourongxing/newsnow" target="_blank" rel="noreferrer">NewsNow © 2024 ourongxing</a>
        <span> · </span>
        <a href={`${Homepage}/blob/main/NOTICE.md`} target="_blank" rel="noreferrer">来源与署名</a>
      </span>
    </>
  )
}
