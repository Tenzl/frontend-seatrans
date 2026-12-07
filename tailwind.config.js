/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ["class"],
    content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
  	extend: {
  		fontFamily: {
  			sans: [
  				'Archivo',
  				'sans-serif'
  			]
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)',
  			xl: 'calc(var(--radius) + 4px)'
  		},
  		letterSpacing: {
  			tighter: 'calc(var(--tracking-normal) - 0.05em)',
  			tight: 'calc(var(--tracking-normal) - 0.025em)',
  			normal: 'var(--tracking-normal)',
  			wide: 'calc(var(--tracking-normal) + 0.025em)',
  			wider: 'calc(var(--tracking-normal) + 0.05em)',
  			widest: 'calc(var(--tracking-normal) + 0.1em)'
  		},
  		boxShadow: {
  			'2xs': 'var(--shadow-2xs)',
  			xs: 'var(--shadow-xs)',
  			sm: 'var(--shadow-sm)',
  			DEFAULT: 'var(--shadow)',
  			md: 'var(--shadow-md)',
  			lg: 'var(--shadow-lg)',
  			xl: 'var(--shadow-xl)',
  			'2xl': 'var(--shadow-2xl)'
  		},
  		keyframes: {
  			'accordion-down': {
  				from: {
  					height: '0'
  				},
  				to: {
  					height: 'var(--radix-accordion-content-height)'
  				}
  			},
  			'accordion-up': {
  				from: {
  					height: 'var(--radix-accordion-content-height)'
  				},
  				to: {
  					height: '0'
  				}
  			},
  			'marquee-left': {
  				'0%': {
  					transform: 'translateX(0%)'
  				},
  				'100%': {
  					transform: 'translateX(calc(-100% - var(--marquee-gap)))'
  				}
  			},
  			'marquee-right': {
  				'0%': {
  					transform: 'translateX(calc(-100% - var(--marquee-gap)))'
  				},
  				'100%': {
  					transform: 'translateX(0%)'
  				}
  			},
  			'marquee-up': {
  				'0%': {
  					transform: 'translateY(0%)'
  				},
  				'100%': {
  					transform: 'translateY(calc(-100% - var(--marquee-gap)))'
  				}
  			},
  			'marquee-down': {
  				'0%': {
  					transform: 'translateY(calc(-100% - var(--marquee-gap)))'
  				},
  				'100%': {
  					transform: 'translateY(0%)'
  				}
  			},
  			'marquee-left-rtl': {
  				'0%': {
  					transform: 'translateX(0%)'
  				},
  				'100%': {
  					transform: 'translateX(calc(100% + var(--marquee-gap)))'
  				}
  			},
  			'marquee-right-rtl': {
  				'0%': {
  					transform: 'translateX(calc(100% + var(--marquee-gap)))'
  				},
  				'100%': {
  					transform: 'translateX(0%)'
  				}
  			}
  		},
  		animation: {
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out',
  			'marquee-left': 'marquee-left var(--marquee-duration) linear var(--marquee-loop-count)',
  			'marquee-right': 'marquee-right var(--marquee-duration) linear var(--marquee-loop-count)',
  			'marquee-up': 'marquee-up var(--marquee-duration) linear var(--marquee-loop-count)',
  			'marquee-down': 'marquee-down var(--marquee-duration) linear var(--marquee-loop-count)',
  			'marquee-left-rtl': 'marquee-left-rtl var(--marquee-duration) linear var(--marquee-loop-count)',
  			'marquee-right-rtl': 'marquee-right-rtl var(--marquee-duration) linear var(--marquee-loop-count)'
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
}
