# CLAUDE.md

このファイルは Claude Code がプロジェクトを理解するためのガイドです。

## プロジェクト概要

beatmania IIDX の練習用 Web アプリ。特定の譜面パターン（階段・トリル・同時押しなど）を繰り返し練習するためのツール。GitHub Pages で公開する静的サイト。

## ビルド・開発コマンド

```bash
npm run dev      # 開発サーバー起動 (Vite)
npm run build    # TypeScript コンパイル + Vite ビルド (tsc && vite build)
npm run preview  # ビルド成果物のプレビュー
npx tsc --noEmit # 型チェックのみ
```

## アーキテクチャ

### エントリーポイント

- `index.html` - HTML/CSS。4つの画面 (設定/プレイ/リザルト/コントローラ設定) を DOM で持つ
- `src/main.ts` - 画面制御、設定の読み書き、Game インスタンス管理

### コアモジュール (src/)

| ファイル | 役割 |
|---------|------|
| `types.ts` | 全型定義 (`Note`, `Judgement`, `PlaySettings`, `LaneIndex` 等) |
| `constants.ts` | 定数定義 + 緑数字⇔HI-SPEED 変換関数 |
| `core/Game.ts` | `requestAnimationFrame` ベースのゲームループ。入力→判定→描画を統括 |
| `input/InputManager.ts` | キーボード (イベント駆動) + Gamepad (ポーリング) の入力統合 |
| `judge/JudgeManager.ts` | ±ms の判定窓で PGREAT〜POOR を判定。見逃し POOR 検出 |
| `audio/AudioManager.ts` | Web Audio API で OscillatorNode による動的音声生成 |
| `chart/PatternGenerator.ts` | パターン種別 + BPM/小節数/音符間隔 → `Chart` を生成 |
| `renderer/Renderer.ts` | Canvas 描画。`Renderer` (ゲーム本体) と `PreviewRenderer` (設定画面プレビュー) |

### データフロー

```
InputManager.poll() → Game.loop() → JudgeManager.evaluate() → Renderer.draw()
                                   → AudioManager.playKeySound()
                                   → AudioManager.playMetronomeTick()
```

### 緑数字計算 (本家IIDX準拠)

```
緑数字 = 174000 / (BPM × HI-SPEED × SUDDEN+換算倍率)
SUDDEN+換算倍率 = 1000 / (1000 - 白数字)
```

`constants.ts` の `greenNumberToHiSpeed()` / `hiSpeedToGreenNumber()` で変換。

### レーン構成

- 0: スクラッチ (52px, 赤)
- 1,3,5,7: 白鍵 (42px, 白)
- 2,4,6: 青鍵 (36px, 青)
- 合計幅: 328px (TOTAL_LANE_WIDTH)

## コーディング規約

- TypeScript strict モード (`noUnusedLocals`, `noUnusedParameters` 有効)
- フレームワーク不使用 (vanilla TypeScript)
- CSS は `index.html` の `<style>` タグ内にインライン
- 外部依存なし (devDependencies の vite, typescript のみ)
- 音声ファイル不使用 (Web Audio API で動的生成)

## デプロイ

- `.github/workflows/deploy.yml` で GitHub Actions → GitHub Pages
- `vite.config.ts` の `base: '/iidx-pattern-trainer/'` がリポジトリ名と一致する必要がある
- `main` ブランチへの push で自動デプロイ
