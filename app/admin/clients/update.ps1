\ = 'E:\SALGES\SALGES_Desktop\app\admin\clients\page.tsx'
\ = Get-Content \ -Raw
\ = \ -replace " colis: 18 caisses \(Danone UHT \+ Yaourt\) \, \packaging: 18 ?????? (Danone UHT + Yaourt) \
\ = \ -replace \colis: 24 caisses \(Raibi \+ Moufid\) \, \packaging: 24 ?????? (Raibi + Moufid) \
\ = \ -replace \colis: 12 caisses \(Lait pasteurisé\) \, \packaging: 12 ?????? (Lait pasteurisé) \
\ = \ -replace '<th className=\p-2\>Colisage / Détail</th>', '<th className=\p-2\>??????? / Colisage</th>'
\ = \ -replace '<td className=\p-2 font-sans text-slate-600\>{liv\.colis}</td>', '<td className=\p-2 font-sans text-slate-600\>{liv.packaging}</td>'
Set-Content \ -Value \ -Encoding UTF8
Write-Host \Done\
