// 只讀取定稿攝影機的純數值函式，閱讀手記不需建立 WebGL 場景。
import { flight, length } from '../../../videos/010-cloud-city/flight.js?v=cf48d3437245'

for (const figure of document.querySelectorAll('.wipe')) {
  const slider = figure.querySelector('input')
  function reveal() {
    figure.style.setProperty('--cut', slider.value + '%')
    slider.setAttribute('aria-valuetext', `初版 ${slider.value}%，改建後 ${100 - slider.value}%`)
  }
  slider.addEventListener('input', reveal)
  reveal()
}

const byId = id => document.getElementById(id)
const frame = byId('frame')
const stops = document.querySelectorAll('[data-frame]')
const fps = 60
const count = length * fps
const chart = frame.parentElement
const path = Array.from({length: count + 1}, (_, f) =>
  `${(1000 * f / count).toFixed(2)} ${(180 - 2 * flight(f / fps).speed).toFixed(3)}`
).join(' L')
byId('line').setAttribute('d', 'M' + path)
byId('area').setAttribute('d', 'M' + path + ' V180 H0 Z')

function seek() {
  const current = frame.valueAsNumber
  const t = current / fps
  const pose = flight(t)
  const angle = degrees => (degrees > 0 ? '+' : '') + degrees.toFixed(2) + '°'
  chart.style.setProperty('--at', current / count * 100 + '%')
  chart.style.setProperty('--alt', (1 - pose.speed / 90) * 100 + '%')
  byId('moment').textContent = `${t.toFixed(2)} 秒 · F${current}`
  byId('speed').textContent = pose.speed.toFixed(2) + ' m/s'
  byId('distance').textContent = pose.distance.toFixed(2) + ' m'
  byId('grade').textContent = angle(pose.grade)
  byId('pitch').textContent = angle(pose.pitch)
  frame.setAttribute('aria-valuetext', `第 ${current} 格，航速每秒 ${pose.speed.toFixed(2)} 公尺，飛行坡度 ${angle(pose.grade)}，鏡頭仰角 ${angle(pose.pitch)}`)
  byId('inspect').href = `../../../#/video/010-cloud-city?tab=study&t=${t.toFixed(6)}&mode=camera`
  for (const button of stops) button.setAttribute('aria-pressed', button.dataset.frame === frame.value)
}

for (const button of stops) button.addEventListener('click', () => {
  frame.value = button.dataset.frame
  seek()
})
frame.addEventListener('input', seek)
seek()

// 直接從解碼後的分軌取片段。本機靜態伺服器不一定支援 HTTP 區段請求。
const status = document.querySelector('[role=status]')
const tracks = new Map()
let audio
let active = null
async function load(stem) {
  const response = await fetch(`../../../videos/010-cloud-city/audio/${stem}.mp3`)
  if (!response.ok) throw Error(response.status)
  return audio.decodeAudioData(await response.arrayBuffer())
}
function stop() {
  active?.source?.stop()
  active?.button.setAttribute('aria-pressed', 'false')
  status.textContent = ''
  active = null
}
for (const button of document.querySelectorAll('[data-stem]')) {
  button.addEventListener('click', async () => {
    const cancel = active?.button === button
    stop()
    if (cancel) return
    const request = {button}
    active = request
    status.textContent = ' 正在準備聲音…'
    button.setAttribute('aria-pressed', 'true')
    const {stem, start, end} = button.dataset
    try {
      audio ??= new AudioContext()
      await audio.resume()
      if (active !== request) return
      if (!tracks.has(stem)) tracks.set(stem, load(stem))
      const buffer = await tracks.get(stem)
      if (active !== request) return
      const source = audio.createBufferSource()
      const gain = audio.createGain()
      source.buffer = buffer
      source.connect(gain).connect(audio.destination)
      const when = audio.currentTime + .02
      const duration = end - start
      gain.gain.setValueAtTime(0, when).linearRampToValueAtTime(1, when + .025)
        .setValueAtTime(1, when + duration - .1).linearRampToValueAtTime(0, when + duration)
      source.onended = () => { if (active === request) stop() }
      source.start(when, Number(start), duration)
      request.source = source
      status.textContent = ''
    } catch {
      if (active !== request) return
      tracks.delete(stem)
      stop()
      status.textContent = ' 無法載入聲音，請稍後再試。'
    }
  })
}
window.addEventListener('pagehide', stop)
