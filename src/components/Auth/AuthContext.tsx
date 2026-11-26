import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import useAuthFetch, { SESSION_EXPIRED_EVENT } from "../hooks/useAuthFetch";
import type { UserTypes } from "../../interface/interfaces";

export type AuthenticatedContextType= {
    isAuthenticated: boolean;
    verify:(user:UserTypes)=>Promise<void>;
    authChecked:boolean;
    logout:()=>void;
    signin: ()=>void;
    currentUser: AuthDetails|null;
    setCurrentUser:(user:AuthDetails)=>void
}

export interface AuthDetails {
    userId: string;
    email: string;
}
const AuthContext = createContext<AuthenticatedContextType | undefined>(undefined)

export const AuthenticatedFlagProvider: React.FC<{children:React.ReactNode}> = ({children})=>{

    const authUser = useRef<AuthDetails|null>(null)
    let currentUser = authUser.current
    const [isAuthenticated, setIsAuthenicated] = useState<boolean>(false);
    const [authChecked, setAuthChecked] = useState<boolean>(false);

    const {API} = useAuthFetch("")

    // A failed token refresh anywhere in the app ends the session; RequireAuth then redirects to sign-in
    useEffect(()=>{
        const onExpired = ()=>{
            authUser.current = null
            setIsAuthenicated(false)
        }
        window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)
        return ()=>window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)
    }, [])

    const verify = async (user:UserTypes)=>{
        try{
            let response = await API().get(`${user}/me/details`)
            let authDetails = response.data as AuthDetails;
            setCurrentUser(authDetails)
            setIsAuthenicated(true)
        }catch{
            setIsAuthenicated(false)
        }finally{
            setAuthChecked(true)
        }
    }

    const logout = ()=>{
        setIsAuthenicated(false)
    }

    const signin = ()=>{
        setIsAuthenicated(true)
    }
    
    const setCurrentUser = (user:AuthDetails)=>{
        authUser.current = user;
    }
    

    return <AuthContext.Provider value={{isAuthenticated, logout, signin, verify, authChecked, currentUser, setCurrentUser}}>
        {children}
    </AuthContext.Provider>
}

export const useVerifyAuth = ()=>useContext(AuthContext)