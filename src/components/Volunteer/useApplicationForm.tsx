import { useCallback, useMemo, useState } from "react";
import { ApplicationForm, type ApplicationFormProps } from "./ApplicationForm";

/** Opens the application form dialog for a project or initiative */
export const useApplicationForm = ()=>{

    const [isOpen, setIsOpen] = useState(false)
    const [applicationProps, setApplicationProps] = useState<ApplicationFormProps>()

    const openApplicationForm = useCallback((applicationProps: ApplicationFormProps)=>{
        setIsOpen(true)
        setApplicationProps(applicationProps)
    }, [])

    // Same component identity until the target changes, so typing never remounts the form
    const ApplicationModal = useMemo(() => {
        const Modal = () => (isOpen && applicationProps ? <ApplicationForm key={applicationProps.projectId} {...applicationProps}/> : null)
        return Modal
    }, [isOpen, applicationProps])

    return {openApplicationForm, ApplicationModal}
}
