import { useMemo, useState } from 'react'
import { CONFIG } from './config'
import { getCategory, getMarket } from './data'
import { calculate } from './lib/calc'
import StepIndicator from './components/StepIndicator'
import CategoryStep from './components/CategoryStep'
import MarketStep from './components/MarketStep'
import LeadsStep from './components/LeadsStep'
import ResponseStep from './components/ResponseStep'
import Scorecard from './components/Scorecard'
import CtaPanel from './components/CtaPanel'

const TOTAL_STEPS = 4

export default function App() {
  const [step, setStep] = useState(1)
  const [category, setCategory] = useState(null)
  const [marketCode, setMarketCode] = useState(null)
  const [leads, setLeads] = useState(20)
  const [bucket, setBucket] = useState(CONFIG.RESPONSE_BUCKETS[3])
  const [ticket, setTicket] = useState(0)

  const market = getMarket(marketCode)
  const categoryInfo = getCategory(category)
  const suggestedTicket = categoryInfo.suggestedTicket

  const canContinue =
    (step === 1 && !!category) ||
    (step === 2 && !!marketCode) ||
    (step === 3 && leads >= 1) ||
    (step === 4 && !!bucket)

  const result = useMemo(() => {
    if (!category || !marketCode) return null
    return calculate({
      category,
      leadsPerMonth: leads,
      responseBucket: bucket,
      avgTicket: ticket,
    })
  }, [category, leads, bucket, ticket, marketCode])

  const isDone = step > TOTAL_STEPS

  return (
    <div className="page">
      <header className="header">
        <p className="eyebrow">Wedding Vendor Revenue Calculator</p>
        <h1 className="title">How much are slow replies costing you?</h1>
        <p className="subtitle">
          Couples usually write to several vendors and book the first one who answers. See what
          responding faster is worth to your business.
        </p>
      </header>

      <main className="card">
        {!isDone ? (
          <>
            <StepIndicator current={step} />

            {step === 1 && <CategoryStep value={category} onChange={setCategory} />}
            {step === 2 && <MarketStep value={marketCode} onChange={setMarketCode} />}
            {step === 3 && <LeadsStep value={leads} onChange={setLeads} />}
            {step === 4 && (
              <ResponseStep
                value={bucket}
                ticket={ticket}
                suggestedTicket={suggestedTicket}
                symbol={market.symbol}
                onBucket={setBucket}
                onTicket={setTicket}
              />
            )}

            <div className="nav-row">
              {step > 1 && (
                <button type="button" className="btn-ghost" onClick={() => setStep(step - 1)}>
                  ← Back
                </button>
              )}
              <button
                type="button"
                className="btn-primary"
                disabled={!canContinue}
                onClick={() => setStep(step + 1)}
              >
                {step === TOTAL_STEPS ? 'Show my result' : 'Continue →'}
              </button>
            </div>
          </>
        ) : (
          result && (
            <div className="results">
              <Scorecard
                result={result}
                market={market}
                onRestart={() => {
                  setStep(1)
                  setCategory(null)
                  setMarketCode(null)
                  setLeads(20)
                  setBucket(CONFIG.RESPONSE_BUCKETS[3])
                  setTicket(0)
                }}
              />
              <CtaPanel result={result} market={market} category={category} />
            </div>
          )
        )}
      </main>

      <footer className="footer">
        <p>Estimates based on industry benchmarks. Your results depend on your category and market.</p>
      </footer>
    </div>
  )
}
