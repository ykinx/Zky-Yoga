# Script: Replace Tailwind colors with PranaFlow palette
# Run from D:\yoga_studio

$files = Get-ChildItem -Recurse -Path "src" -Include "*.tsx","*.ts" | Where-Object {
  $_.FullName -notmatch "node_modules"
}

$replacements = @(
  # === BACKGROUNDS ===
  # Dark navbar/header backgrounds (espresso)
  @{ From = 'bg-stone-900/95'; To = 'bg-prana-espresso/95' },
  @{ From = 'bg-stone-900'; To = 'bg-prana-espresso' },
  @{ From = 'bg-stone-800/90'; To = 'bg-prana-espresso/80' },
  @{ From = 'bg-stone-800'; To = 'bg-prana-earth/80' },
  @{ From = 'bg-stone-700/50'; To = 'bg-prana-earth/40' },
  @{ From = 'bg-stone-700'; To = 'bg-prana-earth' },

  # Light/neutral backgrounds (offwhite, cream, peach)
  @{ From = 'bg-stone-100/90'; To = 'bg-prana-offwhite/90' },
  @{ From = 'bg-stone-100/80'; To = 'bg-prana-offwhite/80' },
  @{ From = 'bg-stone-100/70'; To = 'bg-prana-offwhite/70' },
  @{ From = 'bg-stone-100'; To = 'bg-prana-offwhite' },
  @{ From = 'bg-stone-50'; To = 'bg-prana-cream' },
  @{ From = 'bg-white'; To = 'bg-prana-offwhite' },

  # Accent backgrounds
  @{ From = 'bg-emerald-700'; To = 'bg-prana-earth' },
  @{ From = 'bg-emerald-800'; To = 'bg-prana-espresso' },
  @{ From = 'bg-emerald-600'; To = 'bg-prana-earth' },
  @{ From = 'bg-emerald-500/20'; To = 'bg-prana-gold/20' },
  @{ From = 'bg-emerald-100'; To = 'bg-prana-sand' },
  @{ From = 'bg-emerald-50'; To = 'bg-prana-cream' },
  @{ From = 'bg-teal-600'; To = 'bg-prana-teal' },
  @{ From = 'bg-teal-400'; To = 'bg-prana-teal' },
  @{ From = 'bg-amber-600'; To = 'bg-prana-gold' },
  @{ From = 'bg-amber-400'; To = 'bg-prana-gold' },
  @{ From = 'bg-amber-50'; To = 'bg-prana-cream' },

  # Gradient backgrounds
  @{ From = 'from-emerald-600'; To = 'from-prana-earth' },
  @{ From = 'to-teal-400'; To = 'to-prana-teal' },
  @{ From = 'from-emerald-700'; To = 'from-prana-earth' },
  @{ From = 'to-emerald-900'; To = 'to-prana-espresso' },

  # === TEXT COLORS ===
  @{ From = 'text-stone-900'; To = 'text-prana-espresso' },
  @{ From = 'text-stone-800'; To = 'text-prana-espresso' },
  @{ From = 'text-stone-700'; To = 'text-prana-earth' },
  @{ From = 'text-stone-600'; To = 'text-prana-brown' },
  @{ From = 'text-stone-500'; To = 'text-prana-brown' },
  @{ From = 'text-stone-400'; To = 'text-prana-brown/70' },
  @{ From = 'text-stone-300'; To = 'text-prana-sand' },
  @{ From = 'text-stone-200'; To = 'text-prana-peach' },
  @{ From = 'text-stone-100'; To = 'text-prana-offwhite' },
  @{ From = 'text-emerald-900'; To = 'text-prana-espresso' },
  @{ From = 'text-emerald-800'; To = 'text-prana-earth' },
  @{ From = 'text-emerald-700'; To = 'text-prana-earth' },
  @{ From = 'text-emerald-600'; To = 'text-prana-earth' },
  @{ From = 'text-emerald-500'; To = 'text-prana-brown' },
  @{ From = 'text-emerald-400'; To = 'text-prana-gold' },
  @{ From = 'text-emerald-300'; To = 'text-prana-gold' },
  @{ From = 'text-emerald-200'; To = 'text-prana-sand' },
  @{ From = 'text-teal-200'; To = 'text-prana-teal' },
  @{ From = 'text-amber-900'; To = 'text-prana-espresso' },
  @{ From = 'text-amber-800'; To = 'text-prana-earth' },
  @{ From = 'text-amber-400'; To = 'text-prana-gold' },
  @{ From = 'text-amber-200'; To = 'text-prana-gold' },
  @{ From = 'text-stone-950'; To = 'text-prana-espresso' },

  # === BORDERS ===
  @{ From = 'border-stone-800/80'; To = 'border-prana-earth/40' },
  @{ From = 'border-stone-800'; To = 'border-prana-earth/60' },
  @{ From = 'border-stone-700'; To = 'border-prana-earth/40' },
  @{ From = 'border-stone-300'; To = 'border-prana-sand' },
  @{ From = 'border-stone-200/80'; To = 'border-prana-peach' },
  @{ From = 'border-stone-200'; To = 'border-prana-sand' },
  @{ From = 'border-stone-100'; To = 'border-prana-peach' },
  @{ From = 'border-emerald-700'; To = 'border-prana-earth' },
  @{ From = 'border-emerald-500/30'; To = 'border-prana-gold/30' },
  @{ From = 'border-emerald-300'; To = 'border-prana-brown' },
  @{ From = 'border-emerald-200'; To = 'border-prana-sand' },

  # === RING / FOCUS ===
  @{ From = 'ring-emerald-500/30'; To = 'ring-prana-gold/30' },
  @{ From = 'ring-emerald-200'; To = 'ring-prana-sand' },
  @{ From = 'ring-1 ring-emerald-200'; To = 'ring-1 ring-prana-sand' },
  @{ From = 'focus:ring-emerald-700/15'; To = 'focus:ring-prana-earth/15' },
  @{ From = 'focus:ring-emerald-600/20'; To = 'focus:ring-prana-earth/20' },
  @{ From = 'focus:ring-2 focus:ring-emerald-600/20'; To = 'focus:ring-2 focus:ring-prana-earth/20' },
  @{ From = 'focus:border-emerald-700'; To = 'focus:border-prana-earth' },
  @{ From = 'focus:border-emerald-600'; To = 'focus:border-prana-earth' },

  # === HOVER ===
  @{ From = 'hover:bg-stone-100'; To = 'hover:bg-prana-peach' },
  @{ From = 'hover:bg-stone-700/50'; To = 'hover:bg-prana-earth/30' },
  @{ From = 'hover:bg-emerald-900'; To = 'hover:bg-prana-espresso' },
  @{ From = 'hover:bg-emerald-800'; To = 'hover:bg-prana-espresso' },
  @{ From = 'hover:bg-emerald-700'; To = 'hover:bg-prana-earth' },
  @{ From = 'hover:bg-emerald-50'; To = 'hover:bg-prana-cream' },
  @{ From = 'hover:border-emerald-300'; To = 'hover:border-prana-brown' },
  @{ From = 'hover:text-stone-900'; To = 'hover:text-prana-espresso' },
  @{ From = 'hover:text-stone-200'; To = 'hover:text-prana-offwhite' },
  @{ From = 'hover:text-emerald-800'; To = 'hover:text-prana-earth' },
  @{ From = 'hover:text-emerald-600'; To = 'hover:text-prana-earth' },

  # === SHADOW ===
  @{ From = 'shadow-emerald-900/40'; To = 'shadow-prana-espresso/40' }
)

$totalChanges = 0

foreach ($file in $files) {
  $content = Get-Content $file.FullName -Raw -Encoding UTF8
  $original = $content
  foreach ($r in $replacements) {
    $content = $content -replace [regex]::Escape($r.From), $r.To
  }
  if ($content -ne $original) {
    Set-Content -Path $file.FullName -Value $content -Encoding UTF8 -NoNewline
    $totalChanges++
    Write-Host "Updated: $($file.Name)"
  }
}

Write-Host "`nDone! Updated $totalChanges file(s)."
