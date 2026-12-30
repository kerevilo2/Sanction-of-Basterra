# Sanction, the demo

An arcade air combat game for Windows. You fly for Gannet Flight, the smallest flight the Navy of Orsenne has, along a border that nobody is supposed to cross.

The demo has missions 1 to 5, eleven jets (the first ones of every line in the aircraft tree), and free flight once you have finished mission 5.

## Play

1. Download `Sanction_Demo_Windows.zip` from [Releases](../../releases).
2. Unpack the whole zip into a folder.
3. Start `Sanction Demo.exe`.

It needs no internet and installs nothing. Windows may say that it does not know the publisher, because the program is not signed: click **More info**, then **Run anyway**.

A mouse and a real graphics card are recommended. A controller works too. If it runs slowly: Settings, Picture, Quality.

| Key | What it does |
| --- | --- |
| Mouse | Steer |
| W / S | Throttle / airbrake |
| Left click | Gun |
| Right click | Missile |
| Scroll wheel | Switch weapon |
| R | Next target |
| F | Flares |
| V | Look at the target |
| Esc | Pause |
| F11 or Alt+Enter | Window or the whole screen |

Extras, Reading the HUD explains everything on the screen.

Settings also has smaller and bigger subtitles, clear, tinted or solid cockpit glass, keys you press once instead of holding, field of view, a frame rate limit, and a page where every controller button can be moved.

Under Settings, Picture you choose between a window, borderless and full screen. **Play in the browser** opens the game in your own browser instead, with your progress. It still comes from the program on your computer, so leave that open while you play.

Your progress is saved on your own computer, in `%APPDATA%\Sanction Demo`.

## Changes

**Demo 1, 30 December** (version 1.41.1)

- Missions 1 to 5
- The aircraft tree, with the first jets of every line
- Free flight after mission 5
- Runs without a browser and without internet

## Run it from this repository

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm start
```

`npm run windows` makes the Windows program in `build/`.

- `game/` is the game itself, a web page made with three.js
- `main.js` and `preload.js` are the window around it, made with Electron

## Other people's work in it

- [three.js](https://threejs.org), MIT license
- [Electron](https://www.electronjs.org), MIT license
- Fonts: Saira, Saira Condensed, Saira Stencil One, Caveat and Courier Prime, SIL Open Font License
