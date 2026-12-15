(function () {
  'use strict';

  var seq = 0;
  var pending = Object.create(null);
  var readyQueue = [];
  var hostReady = false;
  var initialContext = null;

  function ensureEmbeddedClass() {
    if (document.body && !document.body.classList.contains('civitrack-hybrid-embedded')) {
      document.body.classList.add('civitrack-hybrid-embedded');
    }
  }

  function applyLayoutClass(ctx) {
    if (!document.body) return;
    ensureEmbeddedClass();
    var mode = (ctx && ctx.layoutMode)
      ? String(ctx.layoutMode).toUpperCase()
      : (ctx && ctx.authenticated ? 'AUTHENTICATED' : 'PUBLIC');
    if (mode === 'AUTHENTICATED') {
      document.body.classList.remove('civitrack-layout-public');
      document.body.classList.add('civitrack-layout-authenticated');
    } else {
      document.body.classList.remove('civitrack-layout-authenticated');
      document.body.classList.add('civitrack-layout-public');
    }
  }

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var iconPathCache = Object.assign(Object.create(null), {
    close: 'M6.4 19.0 5.0 17.6 10.60 12.0 5.0 6.39 6.4 5.0 12.0 10.6 17.6 5.0 19.0 6.39 13.4 12.0 19.0 17.6 17.6 19.0 12.0 13.39Z',
    chevron_right: 'M12.60 12.0 8.0 7.39 9.4 6.0 15.4 12.0 9.4 18.0 8.0 16.6Z',
    chevron_left: 'M14.0 18.0 8.0 12.0 14.0 6.0 15.4 7.39 10.8 12.0 15.4 16.6Z',
    search: 'M19.6 21.0 13.3 14.7Q12.55 15.29 11.57 15.64Q10.60 16.0 9.5 16.0Q6.77 16.0 4.88 14.11Q3.0 12.22 3.0 9.5Q3.0 6.77 4.88 4.88Q6.77 3.0 9.5 3.0Q12.22 3.0 14.11 4.88Q16.0 6.77 16.0 9.5Q16.0 10.6 15.65 11.57Q15.3 12.54 14.70 13.29L21.0 19.6ZM9.5 14.0Q11.37 14.0 12.68 12.68Q14.0 11.37 14.0 9.5Q14.0 7.62 12.68 6.31Q11.37 5.0 9.5 5.0Q7.62 5.0 6.31 6.31Q5.0 7.62 5.0 9.5Q5.0 11.37 6.31 12.68Q7.62 14.0 9.5 14.0Z',
    location_on: 'M12.0 12.0Q12.82 12.0 13.41 11.41Q14.0 10.82 14.0 10.0Q14.0 9.17 13.41 8.58Q12.82 8.0 12.0 8.0Q11.17 8.0 10.58 8.58Q10.0 9.17 10.0 10.0Q10.0 10.82 10.58 11.41Q11.17 12.0 12.0 12.0ZM12.0 19.35Q15.05 16.55 16.52 14.26Q18.0 11.97 18.0 10.2Q18.0 7.47 16.26 5.73Q14.52 4.0 12.0 4.0Q9.47 4.0 7.73 5.73Q6.0 7.47 6.0 10.2Q6.0 11.97 7.47 14.26Q8.95 16.55 12.0 19.35ZM12.0 22.0Q7.97 18.57 5.98 15.63Q4.0 12.7 4.0 10.2Q4.0 6.44 6.41 4.22Q8.82 2.0 12.0 2.0Q15.17 2.0 17.58 4.22Q20.0 6.44 20.0 10.2Q20.0 12.7 18.01 15.63Q16.02 18.57 12.0 22.0Z',
    calendar_today: 'M5.0 22.0Q4.17 22.0 3.58 21.41Q3.0 20.82 3.0 20.0V6.0Q3.0 5.17 3.58 4.58Q4.17 4.0 5.0 4.0H6.0V2.0H8.0V4.0H16.0V2.0H18.0V4.0H19.0Q19.82 4.0 20.41 4.58Q21.0 5.17 21.0 6.0V20.0Q21.0 20.82 20.41 21.41Q19.82 22.0 19.0 22.0ZM5.0 20.0H19.0V10.0H5.0ZM5.0 8.0H19.0V6.0H5.0Z',
    add: 'M11.0 13.0H5.0V11.0H11.0V5.0H13.0V11.0H19.0V13.0H13.0V19.0H11.0Z',
    remove: 'M5.0 13.0V11.0H19.0V13.0Z',
    my_location: 'M11.0 22.95V20.95Q7.87 20.6 5.63 18.36Q3.40 16.12 3.05 13.0H1.05V11.0H3.05Q3.40 7.87 5.63 5.63Q7.87 3.39 11.0 3.04V1.04H13.0V3.04Q16.12 3.39 18.36 5.63Q20.6 7.87 20.95 11.0H22.95V13.0H20.95Q20.6 16.12 18.36 18.36Q16.12 20.6 13.0 20.95V22.95ZM12.0 19.0Q14.9 19.0 16.95 16.95Q19.0 14.9 19.0 12.0Q19.0 9.1 16.95 7.05Q14.9 5.0 12.0 5.0Q9.1 5.0 7.05 7.05Q5.0 9.1 5.0 12.0Q5.0 14.9 7.05 16.95Q9.1 19.0 12.0 19.0ZM12.0 16.0Q10.35 16.0 9.17 14.82Q8.0 13.64 8.0 12.0Q8.0 10.35 9.17 9.17Q10.35 8.0 12.0 8.0Q13.65 8.0 14.82 9.17Q16.0 10.35 16.0 12.0Q16.0 13.64 14.82 14.82Q13.65 16.0 12.0 16.0ZM12.0 14.0Q12.82 14.0 13.41 13.41Q14.0 12.82 14.0 12.0Q14.0 11.17 13.41 10.58Q12.82 10.0 12.0 10.0Q11.17 10.0 10.58 10.58Q10.0 11.17 10.0 12.0Q10.0 12.82 10.58 13.41Q11.17 14.0 12.0 14.0Z',
    filter_alt_off: 'M14.8 11.97 13.37 10.54 16.95 6.0H8.82L6.82 4.0H19.0Q19.62 4.0 19.9 4.54Q20.17 5.09 19.8 5.59ZM19.77 22.6 14.0 16.82V19.0Q14.0 19.42 13.71 19.71Q13.42 20.0 13.0 20.0H11.0Q10.57 20.0 10.28 19.71Q10.0 19.42 10.0 19.0V12.82L1.40 4.22L2.80 2.79L21.20 21.2Z',
    add_circle: 'M11.0 17.0H13.0V13.0H17.0V11.0H13.0V7.0H11.0V11.0H7.0V13.0H11.0ZM12.0 22.0Q9.92 22.0 8.10 21.21Q6.27 20.42 4.92 19.07Q3.57 17.72 2.78 15.9Q2.0 14.07 2.0 12.0Q2.0 9.92 2.78 8.09Q3.57 6.27 4.92 4.92Q6.27 3.57 8.10 2.78Q9.92 2.0 12.0 2.0Q14.07 2.0 15.90 2.78Q17.72 3.57 19.07 4.92Q20.42 6.27 21.21 8.09Q22.0 9.92 22.0 12.0Q22.0 14.07 21.21 15.9Q20.42 17.72 19.07 19.07Q17.72 20.42 15.90 21.21Q14.07 22.0 12.0 22.0ZM12.0 20.0Q15.35 20.0 17.67 17.67Q20.0 15.35 20.0 12.0Q20.0 8.64 17.67 6.32Q15.35 4.0 12.0 4.0Q8.65 4.0 6.32 6.32Q4.0 8.64 4.0 12.0Q4.0 15.35 6.32 17.67Q8.65 20.0 12.0 20.0Z',
    warning: 'M1.0 21.0 12.0 2.0 23.0 21.0ZM4.45 19.0H19.55L12.0 6.0ZM12.0 18.0Q12.42 18.0 12.71 17.71Q13.0 17.42 13.0 17.0Q13.0 16.57 12.71 16.28Q12.42 16.0 12.0 16.0Q11.57 16.0 11.28 16.28Q11.0 16.57 11.0 17.0Q11.0 17.42 11.28 17.71Q11.57 18.0 12.0 18.0ZM11.0 15.0H13.0V10.0H11.0Z',
    edit_road: 'M16.0 12.12V4.0H18.0V10.12ZM4.0 20.0V4.0H6.0V20.0ZM10.0 8.0V4.0H12.0V8.0ZM10.0 14.0V10.0H12.0V14.0ZM10.0 20.0V16.0H12.0V20.0ZM14.0 20.0V16.92L19.52 11.42Q19.75 11.2 20.02 11.1Q20.3 11.0 20.57 11.0Q20.87 11.0 21.15 11.11Q21.42 11.22 21.65 11.45L22.57 12.37Q22.77 12.6 22.88 12.87Q23.0 13.14 23.0 13.42Q23.0 13.7 22.9 13.98Q22.8 14.27 22.57 14.5L17.07 20.0ZM15.5 18.5H16.45L19.47 15.45L19.02 14.97L18.55 14.52L15.5 17.55Z',
    texture: 'M16.0 12.12V4.0H18.0V10.12ZM4.0 20.0V4.0H6.0V20.0ZM10.0 8.0V4.0H12.0V8.0ZM10.0 14.0V10.0H12.0V14.0ZM10.0 20.0V16.0H12.0V20.0ZM14.0 20.0V16.92L19.52 11.42Q19.75 11.2 20.02 11.1Q20.3 11.0 20.57 11.0Q20.87 11.0 21.15 11.11Q21.42 11.22 21.65 11.45L22.57 12.37Q22.77 12.6 22.88 12.87Q23.0 13.14 23.0 13.42Q23.0 13.7 22.9 13.98Q22.8 14.27 22.57 14.5L17.07 20.0ZM15.5 18.5H16.45L19.47 15.45L19.02 14.97L18.55 14.52L15.5 17.55Z',
    directions_walk: 'M12.0 6.0Q11.17 6.0 10.58 5.41Q10.0 4.82 10.0 3.99Q10.0 3.17 10.58 2.58Q11.17 2.0 12.0 2.0Q12.82 2.0 13.41 2.58Q14.0 3.17 14.0 3.99Q14.0 4.82 13.41 5.41Q12.82 6.0 12.0 6.0ZM9.0 22.0V9.0Q7.5 8.87 5.95 8.62Q4.4 8.37 3.0 8.0L3.5 6.0Q5.45 6.52 7.65 6.76Q9.85 7.0 12.0 7.0Q14.15 7.0 16.35 6.76Q18.55 6.52 20.5 6.0L21.0 8.0Q19.6 8.37 18.05 8.62Q16.5 8.87 15.0 9.0V22.0H13.0V16.0H11.0V22.0Z',
    storefront: 'M18.0 23.0V20.0H15.0V18.0H18.0V15.0H20.0V18.0H23.0V20.0H20.0V23.0ZM2.0 20.0V14.0H1.0V12.0L2.0 7.0H17.0L18.0 12.0V14.0H17.0V17.0H15.0V14.0H11.0V20.0ZM4.0 18.0H9.0V14.0H4.0ZM2.0 6.0V4.0H17.0V6.0ZM3.05 12.0H15.95L15.35 9.0H3.65Z',
    local_parking: 'M12.0 12.0Q12.82 12.0 13.41 11.41Q14.0 10.82 14.0 10.0Q14.0 9.17 13.41 8.58Q12.82 8.0 12.0 8.0Q11.17 8.0 10.58 8.58Q10.0 9.17 10.0 10.0Q10.0 10.82 10.58 11.41Q11.17 12.0 12.0 12.0ZM12.0 19.35Q15.05 16.55 16.52 14.26Q18.0 11.97 18.0 10.2Q18.0 7.47 16.26 5.73Q14.52 4.0 12.0 4.0Q9.47 4.0 7.73 5.73Q6.0 7.47 6.0 10.2Q6.0 11.97 7.47 14.26Q8.95 16.55 12.0 19.35ZM12.0 22.0Q7.97 18.57 5.98 15.63Q4.0 12.7 4.0 10.2Q4.0 6.44 6.41 4.22Q8.82 2.0 12.0 2.0Q15.17 2.0 17.58 4.22Q20.0 6.44 20.0 10.2Q20.0 12.7 18.01 15.63Q16.02 18.57 12.0 22.0Z',
    tune: 'M11.0 21.0V15.0H13.0V17.0H21.0V19.0H13.0V21.0ZM3.0 19.0V17.0H9.0V19.0ZM7.0 15.0V13.0H3.0V11.0H7.0V9.0H9.0V15.0ZM11.0 13.0V11.0H21.0V13.0ZM15.0 9.0V3.0H17.0V5.0H21.0V7.0H17.0V9.0ZM3.0 7.0V5.0H13.0V7.0Z',
    refresh: 'M12.0 20.0Q8.65 20.0 6.32 17.67Q4.0 15.35 4.0 12.0Q4.0 8.64 6.32 6.32Q8.65 4.0 12.0 4.0Q13.72 4.0 15.3 4.71Q16.87 5.42 18.0 6.75V4.0H20.0V11.0H13.0V9.0H17.2Q16.40 7.59 15.01 6.79Q13.62 6.0 12.0 6.0Q9.5 6.0 7.75 7.75Q6.0 9.5 6.0 12.0Q6.0 14.5 7.75 16.25Q9.5 18.0 12.0 18.0Q13.92 18.0 15.47 16.9Q17.02 15.79 17.65 14.0H19.75Q19.05 16.65 16.9 18.32Q14.75 20.0 12.0 20.0Z',
    location_off: 'M14.0 10.0Q14.0 9.17 13.41 8.58Q12.82 8.0 12.0 8.0Q11.75 8.0 11.52 8.05Q11.3 8.1 11.10 8.22L13.77 10.89Q13.9 10.7 13.95 10.47Q14.0 10.25 14.0 10.0ZM18.2 15.32 16.75 13.87Q17.37 12.82 17.68 11.91Q18.0 11.0 18.0 10.2Q18.0 7.47 16.26 5.73Q14.52 4.0 12.0 4.0Q10.9 4.0 9.93 4.33Q8.97 4.67 8.20 5.32L6.77 3.89Q7.85 2.97 9.20 2.48Q10.55 2.0 12.0 2.0Q15.17 2.0 17.58 4.22Q20.0 6.44 20.0 10.2Q20.0 11.39 19.55 12.66Q19.1 13.92 18.2 15.32ZM14.27 17.1 6.10 8.92Q6.05 9.22 6.02 9.55Q6.0 9.87 6.0 10.2Q6.0 11.97 7.47 14.26Q8.95 16.55 12.0 19.35Q12.65 18.77 13.21 18.21Q13.77 17.65 14.27 17.1ZM20.47 23.3 15.67 18.5Q14.87 19.35 13.97 20.22Q13.07 21.1 12.0 22.0Q7.97 18.57 5.98 15.63Q4.0 12.7 4.0 10.2Q4.0 9.39 4.12 8.67Q4.25 7.94 4.47 7.30L0.67 3.5L2.1 2.07L21.90 21.87Z',
    cloud_off: 'M19.8 22.6 17.15 20.0H6.5Q4.2 20.0 2.6 18.4Q1.0 16.8 1.0 14.5Q1.0 12.57 2.18 11.07Q3.37 9.57 5.25 9.14Q5.32 8.95 5.4 8.76Q5.47 8.57 5.55 8.35L1.40 4.19L2.80 2.79L21.20 21.2ZM6.5 18.0H15.15L7.10 9.95Q7.05 10.22 7.02 10.47Q7.0 10.72 7.0 11.0H6.5Q5.05 11.0 4.02 12.02Q3.0 13.04 3.0 14.5Q3.0 15.95 4.02 16.97Q5.05 18.0 6.5 18.0ZM21.6 18.75 20.15 17.35Q20.57 17.0 20.78 16.53Q21.0 16.07 21.0 15.5Q21.0 14.45 20.27 13.72Q19.55 13.0 18.5 13.0H17.0V11.0Q17.0 8.92 15.53 7.46Q14.07 6.0 12.0 6.0Q11.32 6.0 10.70 6.16Q10.07 6.32 9.5 6.67L8.05 5.22Q8.92 4.62 9.91 4.31Q10.9 4.0 12.0 4.0Q14.92 4.0 16.96 6.03Q19.0 8.07 19.0 11.0Q20.72 11.2 21.86 12.48Q23.0 13.77 23.0 15.5Q23.0 16.47 22.62 17.31Q22.25 18.15 21.6 18.75Z',
    progress_activity: 'M12.0 2.0Q12.42 2.0 12.71 2.28Q13.0 2.57 13.0 3.0Q13.0 3.42 12.71 3.71Q12.42 4.0 12.0 4.0Q8.67 4.0 6.33 6.33Q4.0 8.67 4.0 12.0Q4.0 15.32 6.33 17.66Q8.67 20.0 12.0 20.0Q15.32 20.0 17.66 17.66Q20.0 15.32 20.0 12.0Q20.0 11.57 20.28 11.28Q20.57 11.0 21.0 11.0Q21.42 11.0 21.71 11.28Q22.0 11.57 22.0 12.0Q22.0 14.04 21.21 15.87Q20.42 17.7 19.06 19.06Q17.7 20.42 15.88 21.21Q14.07 22.0 12.01 22.0Q9.95 22.0 8.12 21.21Q6.30 20.42 4.93 19.06Q3.57 17.7 2.78 15.87Q2.0 14.04 2.0 11.98Q2.0 9.92 2.78 8.11Q3.57 6.30 4.93 4.93Q6.30 3.57 8.12 2.78Q9.95 2.0 12.0 2.0Z',
    info: 'M11.0 17.0H13.0V11.0H11.0ZM13.0 8.0Q13.0 7.57 12.71 7.28Q12.42 7.0 12.0 7.0Q11.57 7.0 11.28 7.28Q11.0 7.57 11.0 8.0Q11.0 8.42 11.28 8.71Q11.57 9.0 12.0 9.0Q12.42 9.0 12.71 8.71Q13.0 8.42 13.0 8.0ZM12.0 22.0Q9.92 22.0 8.10 21.21Q6.27 20.42 4.92 19.07Q3.57 17.72 2.78 15.9Q2.0 14.07 2.0 12.0Q2.0 9.92 2.78 8.09Q3.57 6.27 4.92 4.92Q6.27 3.57 8.10 2.78Q9.92 2.0 12.0 2.0Q14.07 2.0 15.90 2.78Q17.72 3.57 19.07 4.92Q20.42 6.27 21.21 8.09Q22.0 9.92 22.0 12.0Q22.0 14.07 21.21 15.9Q20.42 17.72 19.07 19.07Q17.72 20.42 15.90 21.21Q14.07 22.0 12.0 22.0ZM12.0 20.0Q15.35 20.0 17.67 17.67Q20.0 15.35 20.0 12.0Q20.0 8.64 17.67 6.32Q15.35 4.0 12.0 4.0Q8.65 4.0 6.32 6.32Q4.0 8.64 4.0 12.0Q4.0 15.35 6.32 17.67Q8.65 20.0 12.0 20.0Z',
    menu: 'M3.0 18.0V16.0H21.0V18.0ZM3.0 13.0V11.0H21.0V13.0ZM3.0 8.0V6.0H21.0V8.0Z',
    verified: 'M10.95 15.54 16.6 9.89 15.17 8.47 10.95 12.7 8.85 10.6 7.42 12.02ZM12.0 22.0Q8.52 21.12 6.26 18.01Q4.0 14.9 4.0 11.1V5.0L12.0 2.0L20.0 5.0V11.1Q20.0 14.9 17.73 18.01Q15.47 21.12 12.0 22.0ZM12.0 19.9Q14.60 19.07 16.3 16.6Q18.0 14.12 18.0 11.1V6.37L12.0 4.12L6.0 6.37V11.1Q6.0 14.12 7.7 16.6Q9.4 19.07 12.0 19.9Z',
    verified_user: 'M10.95 15.54 16.6 9.89 15.17 8.47 10.95 12.7 8.85 10.6 7.42 12.02ZM12.0 22.0Q8.52 21.12 6.26 18.01Q4.0 14.9 4.0 11.1V5.0L12.0 2.0L20.0 5.0V11.1Q20.0 14.9 17.73 18.01Q15.47 21.12 12.0 22.0ZM12.0 19.9Q14.60 19.07 16.3 16.6Q18.0 14.12 18.0 11.1V6.37L12.0 4.12L6.0 6.37V11.1Q6.0 14.12 7.7 16.6Q9.4 19.07 12.0 19.9Z',
    check_circle: 'M10.60 16.6 17.65 9.54 16.25 8.14 10.60 13.79 7.75 10.95 6.35 12.35ZM12.0 22.0Q9.92 22.0 8.10 21.21Q6.27 20.42 4.92 19.07Q3.57 17.72 2.78 15.9Q2.0 14.07 2.0 12.0Q2.0 9.92 2.78 8.09Q3.57 6.27 4.92 4.92Q6.27 3.57 8.10 2.78Q9.92 2.0 12.0 2.0Q14.07 2.0 15.90 2.78Q17.72 3.57 19.07 4.92Q20.42 6.27 21.21 8.09Q22.0 9.92 22.0 12.0Q22.0 14.07 21.21 15.9Q20.42 17.72 19.07 19.07Q17.72 20.42 15.90 21.21Q14.07 22.0 12.0 22.0ZM12.0 20.0Q15.35 20.0 17.67 17.67Q20.0 15.35 20.0 12.0Q20.0 8.64 17.67 6.32Q15.35 4.0 12.0 4.0Q8.65 4.0 6.32 6.32Q4.0 8.64 4.0 12.0Q4.0 15.35 6.32 17.67Q8.65 20.0 12.0 20.0Z',
    assignment_ind: 'M5.0 21.0Q4.17 21.0 3.58 20.41Q3.0 19.82 3.0 19.0V5.0Q3.0 4.17 3.58 3.58Q4.17 3.0 5.0 3.0H9.2Q9.52 2.12 10.27 1.56Q11.02 1.0 12.0 1.0Q12.97 1.0 13.72 1.56Q14.47 2.12 14.8 3.0H19.0Q19.82 3.0 20.41 3.58Q21.0 4.17 21.0 5.0V19.0Q21.0 19.82 20.41 20.41Q19.82 21.0 19.0 21.0ZM5.0 19.0H19.0V5.0H5.0ZM12.0 11.0Q11.37 11.0 10.93 10.56Q10.5 10.12 10.5 9.5Q10.5 8.87 10.93 8.43Q11.37 8.0 12.0 8.0Q12.62 8.0 13.06 8.43Q13.5 8.87 13.5 9.5Q13.5 10.12 13.06 10.56Q12.62 11.0 12.0 11.0ZM7.0 19.0H17.0V18.75Q15.95 17.87 14.67 17.43Q13.4 17.0 12.0 17.0Q10.60 17.0 9.32 17.43Q8.05 17.87 7.0 18.75Z',
    event: 'M14.5 18.0Q13.45 18.0 12.72 17.27Q12.0 16.55 12.0 15.5Q12.0 14.45 12.72 13.72Q13.45 13.0 14.5 13.0Q15.55 13.0 16.27 13.72Q17.0 14.45 17.0 15.5Q17.0 16.55 16.27 17.27Q15.55 18.0 14.5 18.0ZM5.0 22.0Q4.17 22.0 3.58 21.41Q3.0 20.82 3.0 20.0V6.0Q3.0 5.17 3.58 4.58Q4.17 4.0 5.0 4.0H6.0V2.0H8.0V4.0H16.0V2.0H18.0V4.0H19.0Q19.82 4.0 20.41 4.58Q21.0 5.17 21.0 6.0V20.0Q21.0 20.82 20.41 21.41Q19.82 22.0 19.0 22.0ZM5.0 20.0H19.0V10.0H5.0ZM5.0 8.0H19.0V6.0H5.0Z',
    construction: 'M1.05 21.0V18.2Q1.05 17.37 1.47 16.65Q1.90 15.92 2.65 15.54Q3.92 14.9 5.52 14.45Q7.12 14.0 9.05 14.0Q10.97 14.0 12.57 14.45Q14.17 14.9 15.45 15.54Q16.2 15.92 16.62 16.65Q17.05 17.37 17.05 18.2V21.0ZM3.05 19.0H15.05V18.2Q15.05 17.92 14.91 17.70Q14.77 17.47 14.55 17.35Q13.65 16.9 12.23 16.45Q10.82 16.0 9.05 16.0Q7.27 16.0 5.86 16.45Q4.45 16.9 3.55 17.35Q3.32 17.47 3.18 17.70Q3.05 17.92 3.05 18.2ZM5.05 9.0H4.80Q4.57 9.0 4.43 8.86Q4.3 8.72 4.3 8.5Q4.3 8.27 4.43 8.13Q4.57 8.0 4.80 8.0H5.05Q5.05 6.87 5.60 5.97Q6.15 5.07 7.05 4.54V5.5Q7.05 5.72 7.18 5.86Q7.32 6.0 7.55 6.0Q7.77 6.0 7.91 5.86Q8.05 5.72 8.05 5.5V4.14Q8.27 4.07 8.52 4.03Q8.77 4.0 9.05 4.0Q9.32 4.0 9.57 4.03Q9.82 4.07 10.05 4.14V5.5Q10.05 5.72 10.18 5.86Q10.32 6.0 10.55 6.0Q10.77 6.0 10.91 5.86Q11.05 5.72 11.05 5.5V4.54Q11.95 5.07 12.5 5.97Q13.05 6.87 13.05 8.0H13.3Q13.52 8.0 13.66 8.13Q13.8 8.27 13.8 8.5Q13.8 8.72 13.66 8.86Q13.52 9.0 13.3 9.0H13.05Q13.05 10.64 11.87 11.82Q10.70 13.0 9.05 13.0Q7.4 13.0 6.22 11.82Q5.05 10.64 5.05 9.0Z',
    engineering: 'M1.05 21.0V18.2Q1.05 17.37 1.47 16.65Q1.90 15.92 2.65 15.54Q3.92 14.9 5.52 14.45Q7.12 14.0 9.05 14.0Q10.97 14.0 12.57 14.45Q14.17 14.9 15.45 15.54Q16.2 15.92 16.62 16.65Q17.05 17.37 17.05 18.2V21.0ZM3.05 19.0H15.05V18.2Q15.05 17.92 14.91 17.70Q14.77 17.47 14.55 17.35Q13.65 16.9 12.23 16.45Q10.82 16.0 9.05 16.0Q7.27 16.0 5.86 16.45Q4.45 16.9 3.55 17.35Q3.32 17.47 3.18 17.70Q3.05 17.92 3.05 18.2Z',
    cancel: 'M8.4 17.0 12.0 13.39 15.60 17.0 17.0 15.6 13.4 12.0 17.0 8.39 15.60 7.0 12.0 10.6 8.4 7.0 7.0 8.39 10.60 12.0 7.0 15.6ZM12.0 22.0Q9.92 22.0 8.10 21.21Q6.27 20.42 4.92 19.07Q3.57 17.72 2.78 15.9Q2.0 14.07 2.0 12.0Q2.0 9.92 2.78 8.09Q3.57 6.27 4.92 4.92Q6.27 3.57 8.10 2.78Q9.92 2.0 12.0 2.0Q14.07 2.0 15.90 2.78Q17.72 3.57 19.07 4.92Q20.42 6.27 21.21 8.09Q22.0 9.92 22.0 12.0Q22.0 14.07 21.21 15.9Q20.42 17.72 19.07 19.07Q17.72 20.42 15.90 21.21Q14.07 22.0 12.0 22.0ZM12.0 20.0Q15.35 20.0 17.67 17.67Q20.0 15.35 20.0 12.0Q20.0 8.64 17.67 6.32Q15.35 4.0 12.0 4.0Q8.65 4.0 6.32 6.32Q4.0 8.64 4.0 12.0Q4.0 15.35 6.32 17.67Q8.65 20.0 12.0 20.0Z',
    map: 'M15.0 21.0 9.0 18.9 4.35 20.7Q3.85 20.9 3.42 20.58Q3.0 20.27 3.0 19.75V5.75Q3.0 5.42 3.18 5.17Q3.37 4.92 3.7 4.79L9.0 3.0L15.0 5.09L19.65 3.29Q20.15 3.09 20.57 3.41Q21.0 3.72 21.0 4.25V18.25Q21.0 18.57 20.81 18.82Q20.62 19.07 20.3 19.2ZM14.0 18.55V6.84L10.0 5.44V17.15ZM16.0 18.55 19.0 17.55V5.69L16.0 6.84ZM5.0 18.3 8.0 17.15V5.44L5.0 6.44Z',
    report_problem: 'M1.0 21.0 12.0 2.0 23.0 21.0ZM4.45 19.0H19.55L12.0 6.0ZM12.0 18.0Q12.42 18.0 12.71 17.71Q13.0 17.42 13.0 17.0Q13.0 16.57 12.71 16.28Q12.42 16.0 12.0 16.0Q11.57 16.0 11.28 16.28Q11.0 16.57 11.0 17.0Q11.0 17.42 11.28 17.71Q11.57 18.0 12.0 18.0ZM11.0 15.0H13.0V10.0H11.0Z',
    add_location_alt: 'M12.0 22.0Q7.97 18.57 5.98 15.63Q4.0 12.7 4.0 10.2Q4.0 6.44 6.41 4.22Q8.82 2.0 12.0 2.0Q12.5 2.0 13.0 2.04V4.07Q12.5 4.0 12.0 4.0Q9.47 4.0 7.73 5.73Q6.0 7.47 6.0 10.2Q6.0 11.97 7.47 14.26Q8.95 16.55 12.0 19.35Q15.05 16.55 16.52 14.26Q18.0 11.97 18.0 10.2V10.0H20.0V10.2Q20.0 12.7 18.01 15.63Q16.02 18.57 12.0 22.0ZM12.0 12.0Q12.82 12.0 13.41 11.41Q14.0 10.82 14.0 10.0Q14.0 9.17 13.41 8.58Q12.82 8.0 12.0 8.0Q11.17 8.0 10.58 8.58Q10.0 9.17 10.0 10.0Q10.0 10.82 10.58 11.41Q11.17 12.0 12.0 12.0ZM18.0 8.0H20.0V5.0H23.0V3.0H20.0V0.0H18.0V3.0H15.0V5.0H18.0Z',
    arrow_back: 'M7.825 13.0 13.425 18.6 12.0 20.0 4.0 12.0 12.0 4.0 13.425 5.39 7.825 11.0H20.0V13.0Z',
    arrow_forward: 'M16.175 13.0H4.0V11.0H16.175L10.575 5.39L12.0 4.0L20.0 12.0L12.0 20.0L10.575 18.6Z'
  });
  var hydrating = false;
  var hydrateScheduled = false;
  var iconObserver = null;

  function collectPendingIconSpans(root) {
    var scope = root && root.querySelectorAll ? root : document;
    var nodes = scope.querySelectorAll ? scope.querySelectorAll('.material-symbols-outlined') : [];
    var items = [];
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var existingSvg = el.querySelector ? el.querySelector('svg.ct-svg-icon') : null;
      if (existingSvg) {
        continue;
      }
      if (el.classList && el.classList.contains('ct-svg-hydrated')) {
        el.classList.remove('ct-svg-hydrated');
      }
      var raw = (el.textContent || '').trim();
      if (!raw && el.getAttribute) {
        raw = (el.getAttribute('data-ct-icon') || '').trim();
      }
      if (!raw || !/^[a-z0-9_.-]+$/i.test(raw)) {
        continue;
      }
      items.push({ el: el, name: raw });
    }
    return items;
  }

  function fetchMissingIconPaths(names) {
    if (!names.length || !window.civitrackHost || typeof window.civitrackHost.getIconPathsJson !== 'function') {
      return;
    }
    try {
      var rawJson = window.civitrackHost.getIconPathsJson(JSON.stringify(names));
      var map = rawJson ? JSON.parse(rawJson) : {};
      for (var i = 0; i < names.length; i++) {
        var key = names[i];
        if (map && typeof map[key] === 'string' && map[key]) {
          iconPathCache[key] = map[key];
        } else if (!Object.prototype.hasOwnProperty.call(iconPathCache, key)) {
          iconPathCache[key] = null;
        }
      }
    } catch (_) {
      // Keep bundled fallback paths intact if bridge lookup fails
    }
  }

  function hydrateIcons(root) {
    if (hydrating || !document.body) return;

    var items = collectPendingIconSpans(root || document);
    if (!items.length) return;

    var missingMap = Object.create(null);
    var missingList = [];
    for (var i = 0; i < items.length; i++) {
      var iconName = items[i].name;
      if (!Object.prototype.hasOwnProperty.call(iconPathCache, iconName) && !missingMap[iconName]) {
        missingMap[iconName] = true;
        missingList.push(iconName);
      }
    }
    if (missingList.length) {
      fetchMissingIconPaths(missingList);
    }

    hydrating = true;
    try {
      for (var j = 0; j < items.length; j++) {
        var entry = items[j];
        var d = iconPathCache[entry.name];
        if (!d) continue;

        var span = entry.el;
        var svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('class', 'ct-svg-icon');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'currentColor');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');

        var path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', d);
        svg.appendChild(path);

        span.setAttribute('data-ct-icon', entry.name);
        span.classList.add('ct-svg-hydrated');
        while (span.firstChild) {
          span.removeChild(span.firstChild);
        }
        span.appendChild(svg);
      }
    } finally {
      hydrating = false;
    }
  }

  function scheduleHydrateIcons() {
    if (hydrateScheduled || hydrating) return;
    hydrateScheduled = true;
    var runner = function () {
      hydrateScheduled = false;
      hydrateIcons(document);
    };
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(runner);
    } else {
      window.setTimeout(runner, 0);
    }
  }

  function startIconObserver() {
    if (iconObserver || !document.body || typeof MutationObserver === 'undefined') return;
    iconObserver = new MutationObserver(function (mutations) {
      if (hydrating) return;
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i];
        if (m.type === 'childList' && (m.addedNodes.length > 0 || (m.target && m.target.classList && m.target.classList.contains('material-symbols-outlined')))) {
          scheduleHydrateIcons();
          return;
        }
        if (m.type === 'characterData') {
          var p = m.target && m.target.parentElement;
          if (p && p.classList && p.classList.contains('material-symbols-outlined')) {
            scheduleHydrateIcons();
            return;
          }
        }
      }
    });
    iconObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      ensureEmbeddedClass();
      startIconObserver();
      hydrateIcons(document);
    });
  } else {
    ensureEmbeddedClass();
    startIconObserver();
    hydrateIcons(document);
  }

  function flushReady() {
    if (!hostReady) return;
    while (readyQueue.length > 0) {
      var fn = readyQueue.shift();
      try {
        fn(initialContext || {});
      } catch (e) {
        if (window.console && console.error) console.error('CiviTrack onReady error:', e);
      }
    }
  }

  window.__onCiviTrackHostReady = function (contextJson) {
    ensureEmbeddedClass();
    startIconObserver();
    hydrateIcons(document);
    try {
      initialContext = typeof contextJson === 'string' ? JSON.parse(contextJson) : (contextJson || {});
    } catch (_) {
      initialContext = {};
    }
    applyLayoutClass(initialContext);
    hostReady = true;
    flushReady();
    scheduleHydrateIcons();
  };

  window.__civitrackUpdateLayout = function (contextJson) {
    try {
      initialContext = typeof contextJson === 'string' ? JSON.parse(contextJson) : (contextJson || {});
    } catch (_) {
      initialContext = initialContext || {};
    }
    applyLayoutClass(initialContext);
  };

  window.__civitrackResolve = function (reqId, payloadJson) {
    var entry = pending[reqId];
    if (!entry) return;
    delete pending[reqId];
    try {
      var parsed = (payloadJson === undefined || payloadJson === null || payloadJson === '')
        ? null
        : (typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson);
      entry.resolve(parsed);
    } catch (e) {
      entry.reject(new Error('Réponse JSON invalide depuis JavaFX'));
    }
  };

  window.__civitrackReject = function (reqId, message) {
    var entry = pending[reqId];
    if (!entry) return;
    delete pending[reqId];
    entry.reject(new Error(message || 'Erreur inconnue'));
  };

  function call(action, payload) {
    return new Promise(function (resolve, reject) {
      var invoke = function () {
        if (!window.civitrackHost || typeof window.civitrackHost.dispatch !== 'function') {
          reject(new Error('Pont JavaFX indisponible'));
          return;
        }
        var reqId = String(++seq);
        pending[reqId] = { resolve: resolve, reject: reject };
        try {
          window.civitrackHost.dispatch(reqId, String(action), JSON.stringify(payload || {}));
        } catch (err) {
          delete pending[reqId];
          reject(err);
        }
      };

      if (hostReady && window.civitrackHost) {
        invoke();
      } else {
        readyQueue.push(invoke);
      }
    });
  }

  function navigate(route, params) {
    var payload = { route: String(route || ''), params: params || {} };
    if (hostReady && window.civitrackHost && typeof window.civitrackHost.navigate === 'function') {
      window.civitrackHost.navigate(payload.route, JSON.stringify(payload.params));
      return true;
    }
    readyQueue.push(function () {
      if (window.civitrackHost && typeof window.civitrackHost.navigate === 'function') {
        window.civitrackHost.navigate(payload.route, JSON.stringify(payload.params));
      }
    });
    return false;
  }

  function onReady(fn) {
    if (typeof fn !== 'function') return;
    if (hostReady) {
      try { fn(initialContext || {}); } catch (e) { console.error(e); }
    } else {
      readyQueue.push(fn);
    }
  }

  // Global navigation interceptor for Stitch anchors & [data-route] buttons
  document.addEventListener('click', function (ev) {
    var target = ev.target && ev.target.closest ? ev.target.closest('a[href^="#/"], [data-route]') : null;
    if (!target) return;
    // Allow page-specific JS handlers that inspect data-report-id or explicit preventDefault if already handled?
    // Only navigate via JavaFX if target explicitly points to an app route and isn't an in-page modal/tab button.
    var explicitRoute = target.getAttribute('data-route') || target.getAttribute('href');
    if (!explicitRoute) return;
    if (explicitRoute.charAt(0) === '#') explicitRoute = explicitRoute.slice(1);
    if (explicitRoute.indexOf('/') !== 0) return;

    // Skip if element is a tab or inside-page filter/action with data-no-nav
    if (target.hasAttribute('data-no-nav') || target.getAttribute('role') === 'tab') return;

    ev.preventDefault();
    ev.stopPropagation();
    var params = {};
    if (target.getAttribute('data-report-id')) params.idSignalement = target.getAttribute('data-report-id');
    if (target.getAttribute('data-report-ref')) params.reference = target.getAttribute('data-report-ref');
    if (target.getAttribute('data-intervention-id')) params.idIntervention = target.getAttribute('data-intervention-id');
    navigate(explicitRoute, params);
  }, true);

  window.civitrack = {
    call: call,
    navigate: navigate,
    onReady: onReady,
    hydrateIcons: hydrateIcons,
    getContext: function () { return initialContext || {}; }
  };
})();
