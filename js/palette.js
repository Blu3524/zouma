/* 八间屋子的颜色和文字。wall 墙、wall2 墙缝和暗纹、lamp 灯光、plate 机身、slot 铭牌槽、key 键帽、ink 键帽上的字、text 桌面上的字、accent 点缀 */
window.ZM = window.ZM || {};
ZM.ROOMS = [
  { id: 'three', zi: '立', tool: 'Three.js', url: 'https://threejs.org', line: '让画面有前后左右，能绕着看。', hint: '点一下马，光点会炸开', wall: '#1f5597', wall2: '#0a2c5c', lamp: '#d6e9ff', plate: '#143f78', slot: '#0b2241', key: '#eaf1fa', ink: '#0e2f5e', text: '#eaf3ff', accent: '#ffb63d' },
  { id: 'anime', zi: '编', tool: 'Anime.js', url: 'https://animejs.com', line: '成百上千个小零件，按次序一起动。', hint: '点哪里，波纹就从哪里散开', wall: '#d63d20', wall2: '#8a1908', lamp: '#ffe9cc', plate: '#a92913', slot: '#5b160a', key: '#fff0df', ink: '#8c1c0a', text: '#fff0e0', accent: '#ffd264' },
  { id: 'tween', zi: '缓', tool: 'Tween.js', url: 'https://github.com/tweenjs/tween.js', line: '快慢有讲究，动作才像活的。', hint: '点一下马，它会跳', wall: '#e6b6c7', wall2: '#c27f99', lamp: '#fff3f2', plate: '#cf90a8', slot: '#e8cad5', key: '#fff7f8', ink: '#5b1f4b', text: '#4f1840', accent: '#7c2c63' },
  { id: 'ammo', zi: '撞', tool: 'Ammo.js', url: 'https://github.com/kripken/ammo.js', line: '重量、碰撞、散落，都照物理来。', hint: '点一下马，扔个球过去', wall: '#dfab27', wall2: '#a06c08', lamp: '#fff2cb', plate: '#ba8312', slot: '#dec38d', key: '#fff7df', ink: '#573700', text: '#432a00', accent: '#0d5f63' },
  { id: 'texture', zi: '纹', tool: 'TSL Textures', url: 'https://boytchev.github.io/tsl-textures/', line: '木头、石头、斑马，纹理全靠算。', hint: '点一下马，换一身', wall: '#a5583a', wall2: '#55210f', lamp: '#ffe3c4', plate: '#6e321d', slot: '#3b1b10', key: '#fae8d5', ink: '#4a1c0d', text: '#ffeddb', accent: '#f3b767' },
  { id: 'sound', zi: '声', tool: 'SuperCollider', url: 'https://supercollider.github.io', line: '马蹄和旋律，用代码合成。', hint: '横着划过去，拨响琴弦', wall: '#54367f', wall2: '#26103f', lamp: '#f2deff', plate: '#371f5b', slot: '#1e1131', key: '#f1e8fb', ink: '#2d1650', text: '#f5ebff', accent: '#ff9c66' },
  { id: 'frames', zi: '帧', tool: 'Remotion', url: 'https://www.remotion.dev', line: '视频就是一格一格排好的画。', hint: '点一支片子，放大看', wall: '#cde2e8', wall2: '#8fb2bd', lamp: '#ffffff', plate: '#9fc0ca', slot: '#d1e1e6', key: '#ffffff', ink: '#143c4a', text: '#143c4a', accent: '#d8432a' },
  { id: 'cut', zi: '剪', tool: 'FFmpeg', url: 'https://ffmpeg.org', line: '裁开、拼上、压小，导出成片。', hint: '点一下，重新剪一遍', wall: '#22805d', wall2: '#0a4330', lamp: '#eaffdf', plate: '#11563c', slot: '#092e20', key: '#f0f9ec', ink: '#0a3d2a', text: '#eefbe9', accent: '#f3d24c' }
];
