import { useTranslation } from 'react-i18next';
import ELibraryCoursesScreen from '../elibrary_feature/elibrary_course_section/ELibraryCoursesScreen';
import ParentFolderScreen from '../../general_components/parent_folder_screen/ParentFolderScreen';
import ELibraryListScreenBase from '../elibrary_feature/elibrary_list_section/ELibraryListScreenBase';

const ElibraryCourseComponent = ({ state, handlers, elibrary_ref }) => {
    const { t, i18n } = useTranslation();
    const { app_features_data, elibrary_courses_data, elibrary_course_api_response } = state;
    const { toggleModal, updateELibraryCourseDataInState } = handlers;

    return (
        <>
            {app_features_data.ft_allow_e_library && elibrary_courses_data !== null && elibrary_courses_data.length > 1
                ? <ELibraryCoursesScreen 
                    state={{
                        elibrary_courses_data,
                        elibrary_course_api_response
                    }}
                    handlers={{
                        paymentSuccessCallback: toggleModal,
                        updateELibraryCourseDataInState
                    }}
                />
                : elibrary_course_api_response !== null
                    ? elibrary_course_api_response.folder_details !== undefined
                        ? <ParentFolderScreen 
                            translate={t}
                            app_language={i18n.language}
                            paymentSuccessCallback={toggleModal}
                            course_api_response={elibrary_course_api_response}
                            is_video_course={false}
                        />
                        : <ELibraryListScreenBase 
                            translate={t}
                            ref={elibrary_ref}
                            paymentSuccessCallback={toggleModal}
                            elibrary_course_api_response={elibrary_course_api_response.ebook_course_details}
                            folder_id={null}
                            allow_e_books_download={elibrary_course_api_response.allow_e_books_download}
                        />
                    : null
            }
        </>
    )
}

export default ElibraryCourseComponent