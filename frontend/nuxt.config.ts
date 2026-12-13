export default defineNuxtConfig({
  routeRules: Object.fromEntries(['/mobile','/mobile/**','/admin','/loans','/dashboard'].map(path=>[path,{ssr:false}])),
  modules: [
    '@nuxtjs/tailwindcss',
    '@pinia/nuxt'
  ],
  css: ['~/assets/index.css', '~/assets/liquid-modal.css'],
  tailwindcss: {
    cssPath: '~/assets/index.css'
  },
  vite: {
    server: {
      allowedHosts: ['.trycloudflare.com']
    }
  },
  app: {
    pageTransition: { name: 'page', mode: 'out-in' },
    head: {
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
        { name: 'theme-color', content: '#10b981' }
      ],
      script: [
        {
          innerHTML: "(function(){try{var t=localStorage.getItem('securebank-theme');document.documentElement.classList.toggle('dark',t!=='light');}catch(e){document.documentElement.classList.add('dark');}})();"
        }
      ],
      link: [
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'apple-touch-icon', href: '/icon.svg' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&display=swap' }
      ]
    }
  }
});
