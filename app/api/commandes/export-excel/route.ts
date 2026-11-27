import { NextRequest, NextResponse } from 'next/server'
import { spawn } from 'child_process'
import path from 'path'
import fs from 'fs'
import os from 'os'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { cmdNumber, date, depositaire, lines, emballages } = body

    // Create temp files for input JSON and output XLSX
    const tempDir = os.tmpdir()
    const inputJsonPath = path.join(tempDir, `cmd_in_${Date.now()}_${Math.random().toString(36).substring(7)}.json`)
    const outputXlsxPath = path.join(tempDir, `cmd_out_${Date.now()}_${Math.random().toString(36).substring(7)}.xlsx`)

    await fs.promises.writeFile(inputJsonPath, JSON.stringify(body), 'utf-8')

    const scriptPath = path.join(process.cwd(), 'scripts', 'export_commande_excel.py')

    // Run python script
    await new Promise<void>((resolve, reject) => {
      const py = spawn('python', [scriptPath, inputJsonPath, outputXlsxPath], {
        windowsHide: true,
      })

      let stderr = ''
      py.stderr.on('data', (data) => {
        stderr += data.toString()
      })

      py.on('close', (code) => {
        if (code === 0) {
          resolve()
        } else {
          reject(new Error(`Python process exited with code ${code}: ${stderr}`))
        }
      })

      py.on('error', (err) => {
        reject(err)
      })
    })

    if (!fs.existsSync(outputXlsxPath)) {
      throw new Error('Exported excel file was not created')
    }

    const fileBuffer = await fs.promises.readFile(outputXlsxPath)

    // Clean up temp files
    try {
      await fs.promises.unlink(inputJsonPath)
      await fs.promises.unlink(outputXlsxPath)
    } catch {
      // ignore cleanup errors
    }

    const safeCmd = (cmdNumber || '33-260001').replace(/[^a-zA-Z0-9_-]/g, '_')
    const safeDate = (date || '2026-11-02').replace(/[^a-zA-Z0-9_-]/g, '_')
    const filename = `commande_depositaire_nador_${safeCmd}_${safeDate}.xlsx`

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (err: any) {
    console.error('Error generating commande excel:', err)
    return NextResponse.json(
      { error: 'Failed to generate Excel file', details: err?.message || String(err) },
      { status: 500 }
    )
  }
}

