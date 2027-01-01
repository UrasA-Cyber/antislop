# Grid, spacing and responsive composition

Define spacing tokens with a small number of repeated steps, e.g. 4/8/12/16/24/32/48/64. Pick a maximum content width and readable column widths. Group related controls closely and give separate sections space. Let typography and content determine breakpoints instead of forcing all pages into arbitrary cards.

Use CSS Grid for two-dimensional alignment and Flexbox for one-dimensional flows. Build mobile-first when possible; use minmax(0,1fr), wrapping and logical properties. Test 320/390/768/1024/1440px and text zoom. Fixed-width tables may need labeled local scroll containers; do not hide document overflow as a substitute for a fix. Maintain logical source order and keyboard focus order.
