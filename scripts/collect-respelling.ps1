# Development-only Wiktionary snapshot for the respelling audit. Not packaged.
$ErrorActionPreference = 'Stop'
$words = @(
  'economics','comfortable','pronunciation','psychology','beautiful','enough','politics','water',
  'cat','dog','horse','walk','play','want','run','swim','make','child','mouse','foot','go','buy','think',
  'better','biggest','happier',"doesn't","can't","John's",'cats','dogs','horses','walked','played','wanted',
  'running','swimming','making','children','mice','feet','went','bought','thought',
  'peculiar','person','familiar','normal','expected','strange','pour','every','schedule','data',
  'about','bird','butter','sheep','ship','bed','father','caught','book','food','cup','day','time',
  'boy','now','goat','shipwreck','measure','thin','this','church','judge','sing','yes','red',
  'apple','banana','orange','lemon','grape','strawberry','chocolate','coffee','tea','milk',
  'school','teacher','student','language','dictionary','English','American','British','Canada',
  'morning','evening','afternoon','tomorrow','yesterday','today','summer','winter','spring','autumn',
  'music','computer','internet','browser','extension','window','button','copy','search','word',
  'house','home','family','friend','people','woman','man','girl','boy','sister','brother',
  'love','laugh','learn','read','write','speak','listen','hear','see','look','fast','slow',
  'happy','sad','angry','tired','quiet','loud','bright','dark','green','blue','yellow',
  'river','mountain','forest','ocean','island','weather','rain','snow','wind','sun','moon'
) | Select-Object -Unique
$pages = @()
for ($i = 0; $i -lt $words.Count; $i += 15) {
  $batch = $words[$i..([Math]::Min($i + 14, $words.Count - 1))]
  $query = [uri]::EscapeDataString(($batch -join '|'))
  $url = "https://en.wiktionary.org/w/api.php?action=query&prop=revisions&rvprop=content%7Cids&rvslots=main&titles=$query&format=json&formatversion=2&maxlag=5"
  $response = Invoke-RestMethod -Uri $url -TimeoutSec 30 -Headers @{'Api-User-Agent'='IPAed/0.1.9 (pronunciation respelling audit; local extension development)'}
  foreach ($page in $response.query.pages) {
    if ($page.revisions.Count -gt 0) {
      $pages += [pscustomobject]@{
        word = $page.title
        revision = $page.revisions[0].revid
        wikitext = $page.revisions[0].slots.main.content
      }
    }
  }
  Start-Sleep -Milliseconds 250
}
$out = Join-Path $PSScriptRoot '..\test\fixtures\live-wiktionary-pages.json'
New-Item -ItemType Directory -Force -Path (Split-Path $out) | Out-Null
$pages | ConvertTo-Json -Depth 5 -Compress | Set-Content -Path $out -Encoding utf8
Write-Output "Fetched $($pages.Count) entries to $out"
