import { useCallback, useEffect, useRef, useState } from 'react';
import { WaterPlantScene } from './scene/WaterPlantScene';
import { PROCESS_UNITS } from './scene/plantData';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<WaterPlantScene | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const [flowRunning, setFlowRunning] = useState(true);
  const [panelOpen, setPanelOpen] = useState(true);

  useEffect(() => {
    if (!mountRef.current) return;
    const scene = new WaterPlantScene(mountRef.current, {
      onSelect: (id) => setSelectedId(id),
      onHover: (id) => setHoverId(id),
    });
    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  useEffect(() => {
    sceneRef.current?.setFlowRunning(flowRunning);
  }, [flowRunning]);

  const handleStepClick = useCallback((id: string) => {
    setSelectedId(id);
    setPanelOpen(true);
    sceneRef.current?.select(id);
    sceneRef.current?.focusUnit(id);
  }, []);

  const handleReset = useCallback(() => {
    setSelectedId(null);
    sceneRef.current?.select(null);
    sceneRef.current?.resetView();
  }, []);

  const selected = PROCESS_UNITS.find((u) => u.id === selectedId) ?? null;
  const hovered = PROCESS_UNITS.find((u) => u.id === hoverId) ?? null;

  return (
    <div className="app">
      <div className="scene" ref={mountRef} aria-label="三维水处理厂场景" />

      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <span className="drop" />
          </span>
          <div>
            <h1>Water Plant 3D</h1>
            <p>智慧水处理厂 · 交互式工艺流程可视化</p>
          </div>
        </div>
        <div className="legend">
          <span className="legend-item"><i className="dot live" />运行模拟</span>
          <span className="legend-item"><i className="dot flow" />水流方向</span>
          <span className="hint">拖拽旋转 · 滚轮缩放 · 点击构筑物查看</span>
        </div>
      </header>

      <aside className={`steps ${panelOpen ? 'open' : 'closed'}`}>
        <button className="collapse" onClick={() => setPanelOpen((v) => !v)} aria-label="折叠流程面板">
          {panelOpen ? '‹' : '›'}
        </button>
        <div className="steps-inner">
          <div className="section-title">工艺流程 · PROCESS FLOW</div>
          <ol className="flow-list">
            {PROCESS_UNITS.map((u) => {
              const active = u.id === selectedId;
              const hover = u.id === hoverId;
              return (
                <li key={u.id}>
                  <button
                    className={`flow-item ${active ? 'active' : ''} ${hover ? 'hover' : ''}`}
                    onClick={() => handleStepClick(u.id)}
                  >
                    <span className="step-num" style={{ ['--accent' as string]: `#${u.color.toString(16).padStart(6, '0')}` }}>
                      {String(u.index).padStart(2, '0')}
                    </span>
                    <span className="step-text">
                      <strong>{u.name}</strong>
                      <small>{u.en}</small>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="flow-end"><span>达标出厂水 → 城市管网</span></div>
        </div>
      </aside>

      {selected ? (
        <section className="detail" key={selected.id}>
          <button className="close-detail" onClick={handleReset} aria-label="关闭">×</button>
          <div className="detail-head" style={{ ['--accent' as string]: `#${selected.color.toString(16).padStart(6, '0')}` }}>
            <span className="detail-index">工序 {String(selected.index).padStart(2, '0')}</span>
            <h2>{selected.name}</h2>
            <span className="detail-en">{selected.en}</span>
          </div>
          <p className="detail-summary">{selected.summary}</p>
          <p className="detail-text">{selected.detail}</p>
          <div className="metrics">
            {selected.metrics.map((m) => (
              <div className="metric" key={m.label}>
                <span className="metric-value">{m.value}</span>
                <span className="metric-label">{m.label}</span>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <div className="intro">
          <div className="intro-card">
            <span className="intro-kicker">从原水到清水</span>
            <h2>一座水处理厂的完整旅程</h2>
            <p>沿工艺流程依次经过取水、混凝、沉淀、过滤、消毒与清水储存，最终加压送入城市管网。点击任意构筑物或左侧工序，了解每一环的作用。</p>
            <button className="intro-cta" onClick={() => handleStepClick(PROCESS_UNITS[0].id)}>
              开始导览 <span>→</span>
            </button>
          </div>
        </div>
      )}

      <div className="controls">
        <button className={`ctl ${autoRotate ? 'on' : ''}`} onClick={() => setAutoRotate((v) => !v)}>
          <span className="ico">⟳</span> 自动旋转
        </button>
        <button className={`ctl ${flowRunning ? 'on' : ''}`} onClick={() => setFlowRunning((v) => !v)}>
          <span className="ico">{flowRunning ? '❚❚' : '▶'}</span> {flowRunning ? '暂停水流' : '播放水流'}
        </button>
        <button className="ctl" onClick={handleReset}>
          <span className="ico">⌖</span> 重置视角
        </button>
      </div>

      {hovered && !selected && (
        <div className="hover-tip">{hovered.name} · 点击查看</div>
      )}

      <footer className="footer">Three.js 实时渲染 · 交互式三维教学演示</footer>
    </div>
  );
}
