// Fixed vector artwork shared by the live controls and the inventory.
(function(){
 const paths={
  pack:'M9 5V3h6v2M5 11a7 6 0 0 1 14 0v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1ZM5 12H2v7h3m14-7h3v7h-3M9 9h6m-7 9v-5h8v5m-8-3h8',
  hand:'M7 11V5a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-12 5l-5-7q0-3 3-2l2 2v-2Z',
  fist:'M5 11V6a1.8 1.8 0 0 1 3.6 0v3-5a1.8 1.8 0 0 1 3.6 0v5-4a1.8 1.8 0 0 1 3.6 0v4-2a1.8 1.8 0 0 1 3.6 0v7l-2 4v3H7v-2l-3-4v-3q0-1 1-1h7q1 3-3 4',
  shot:'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM11 12h2',
  dye:'M12 3a9 9 0 0 0 0 18h1c5 0-1-6 3-6h2c7 0 3-12-6-12ZM7 14h.5M8 9h.5M12 7h.5M16 9h.5',
  dish:'M4 4a11 11 0 0 0 16 16ZM11 11l4-4m0-4a6 6 0 0 1 6 6M6 16l-3 5h11',
  chute:'M2 12a10 10 0 0 1 20 0Q19 9 16 12q-4-3-8 0-3-3-6 0ZM8 12Q8 6 12 2q4 4 4 10M2 12l8 8h4l8-8m-14 0 2 8m6-8-2 8',
  bandage:'M3 14 14 3q2-2 4 0l3 3q2 2 0 4L10 21q-2 2-4 0l-3-3q-2-2 0-4ZM7 10l7 7m-4-10 7 7',
  kit:'M3 7h18v13H3zM8 7V4h8v3m-4 4v5m-2.5-2.5h5',
  drink:'M7 6h10v15H7zM6 3h12m-4 6-4 5h4l-3 4',
  key:'M14 14a6 6 0 1 0-4-4l-8 8v4h4v-3h3ZM16 7h.5',
  lock:'M4 10h16v11H4zM7 10V7a5 5 0 0 1 10 0v3m-5 4v3',
  gem:'M2 10l5-6h10l5 6-10 11ZM2 10h20m-15 0 5 11 5-11-5-6Z',
  box:'M2 8l10-5 10 5v9l-10 5-10-5ZM2 8l10 5 10-5m-10 5v9M7 6l10 5v4',
  armor:'M8 3H5l-2 8 3 2v7l6 2 6-2v-7l3-2-2-8h-3l-4 6ZM9 13h6m-6 4h6',
  helm:'M3 13a9 9 0 1 1 18 0v5h-5l-3-4H3ZM3 13v5l7 3v-5',
  crouch:'M18 5a2 2 0 1 0-4 0 2 2 0 0 0 4 0ZM4 13l7-5 3 4h6m-9-4-4 7 7 1 2 5m-9-6-2 5H2',
  crawl:'M20 10a2 2 0 1 0-4 0 2 2 0 0 0 4 0ZM2 17l5-5 3 2 5-1 2 4h5m-9-3-3 3H5',
  stand:'M14 4a2 2 0 1 0-4 0 2 2 0 0 0 4 0ZM6 14l2-6h8l2 6M10 9v6l-1 7m5-13v6l1 7m-5-7h4',
  jump:'M12 17V3m-6 6 6-6 6 6M4 21h16',
  run:'M17 4a2 2 0 1 0-4 0 2 2 0 0 0 4 0ZM4 10l4-3 6 2 3 4h4m-8-5-4 7 6 2-1 5M9 15l-3 4H2'
 };
 window.fieldIcon=id=>'<svg class="field-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[id]+'"/></svg>';
})();
