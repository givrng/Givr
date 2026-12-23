import { Link, Navigate, useLocation } from "react-router-dom"
import { useVerifyAuth } from "./AuthContext"
import { useEffect, useState } from "react"
import { PageLoader } from "../icons"
import { SHARED_ROLE_PATHS, signInPathFor } from "../../utils/safeRedirect"
import useAuthFetch from "../hooks/useAuthFetch"
import { SUPPORT_EMAIL, SUPPORT_PHONE_DISPLAY, SUPPORT_PHONE_TEL, supportMailto } from "../../utils/contact"

type Role = "volunteer"|"organization"
const OTHER_ROLE: Record<Role, Role> = { volunteer: "organization", organization: "volunteer" }


export const RequireAuth:React.FC<{children:React.ReactNode, user:Role}> = ({children, user})=>{
    const verifyAuth = useVerifyAuth()
    const location = useLocation()
    const {API} = useAuthFetch("")
    // Whether the visitor is signed in as the other role: null until checked
    const [signedInAsOther, setSignedInAsOther] = useState<boolean|null>(null)

    // The auth flags are shared app-wide, so they may still describe a check for another role
    // (e.g. right after being redirected from an organization page). Only trust a check made for this role.
    const [checkedFor, setCheckedFor] = useState<Role|null>(null)
    const [attempt, setAttempt] = useState(0)
    useEffect(()=>{
        let cancelled = false
        setCheckedFor(null)
        void (verifyAuth?.verify(user) ?? Promise.resolve()).finally(()=>{ if(!cancelled) setCheckedFor(user) })
        return ()=>{ cancelled = true }
    }, [user, attempt])

    const authChecked = checkedFor === user && Boolean(verifyAuth?.authChecked)
    // We couldn't tell whether they're signed in (server error, no connection). Sending them to sign-in would
    // loop: they'd sign in, land here, fail the same check and be sent back. Say what happened instead.
    const checkFailed = authChecked && !verifyAuth?.isAuthenticated && Boolean(verifyAuth?.authError)
    const notAuthenticated = authChecked && !verifyAuth?.isAuthenticated && !checkFailed

    // A link (e.g. a payment provider's return URL) can land someone on the wrong role's pages.
    // Before asking them to sign in again, check whether they already have a session for the other role.
    useEffect(()=>{
        if(!notAuthenticated) { setSignedInAsOther(null); return }
        let cancelled = false
        API().get(`${OTHER_ROLE[user]}/me/details`)
            .then(()=>{ if(!cancelled) setSignedInAsOther(true) })
            .catch(()=>{ if(!cancelled) setSignedInAsOther(false) })
        return ()=>{ cancelled = true }
    }, [notAuthenticated, user, API])

    if(!authChecked || (notAuthenticated && signedInAsOther === null))
        return <PageLoader color={`${user=='volunteer'?'blue':'green'}`}/>

    if(verifyAuth?.isAuthenticated)
        return children

    if(checkFailed)
        return <AccountCheckFailed role={user} onRetry={()=>setAttempt((n)=>n+1)} signInPath={signInPathFor(user, `${location.pathname}${location.search}`)}/>

    if(signedInAsOther){
        const other = OTHER_ROLE[user]
        const subPath = location.pathname.replace(/^\/[^/]+/, "")
        const target = SHARED_ROLE_PATHS.includes(subPath) ? `/${other}${subPath}` : `/${other}`
        return <Navigate to={target} replace/>
    }

    // Shared project links keep their existing ?redirect=project=<id> flow (also used by Google sign-in)
    const projectId = new URLSearchParams(location.search).get("project")
    if(projectId)
        return <Navigate to={`/signin?redirect=project=${encodeURIComponent(projectId)}`} replace/>

    // We already know the role this page needs, so skip the role picker and come back here after signing in
    return <Navigate to={signInPathFor(user, `${location.pathname}${location.search}`)} replace/>
}

/** Shown when the "are you signed in?" check fails for a reason other than being signed out */
const AccountCheckFailed: React.FC<{role:Role, onRetry:()=>void, signInPath:string}> = ({role, onRetry, signInPath})=>{
    const accent = role === "organization" ? "bg-[#34A853] hover:bg-green-700" : "bg-[#1877F2] hover:bg-[#156cd4]"
    return (
        <div className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-4">
            <div role="alert" className="w-full max-w-md rounded-2xl border border-gray-100 bg-white p-8 text-center shadow-xl">
                <h1 className="text-xl font-bold text-gray-900">We couldn't load your account</h1>
                <p className="mt-2 text-sm leading-6 text-gray-600">
                    This is a problem on our side or with your connection, not with your password. Your account and any payment are safe.
                </p>
                <div className="mt-6 flex flex-col gap-3">
                    <button type="button" onClick={onRetry} className={`rounded-lg px-5 py-3 text-sm font-semibold text-white ${accent}`}>Try again</button>
                    <Link to={signInPath} replace className="rounded-lg border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50">Sign in again</Link>
                </div>
                <p className="mt-6 text-xs leading-5 text-gray-500">
                    Still stuck? Email <a className="font-medium text-[#1877F2] underline" href={supportMailto("Can't load my account")}>{SUPPORT_EMAIL}</a> or call <a className="font-medium text-[#1877F2] underline" href={SUPPORT_PHONE_TEL}>{SUPPORT_PHONE_DISPLAY}</a>.
                </p>
            </div>
        </div>
    )
}
