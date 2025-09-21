import { useTranslation } from "react-i18next";
import VideoCoursesScreen from "../video_course_feature/video_course_section/VideoCoursesScreen";
import ParentFolderScreen from "../../general_components/parent_folder_screen/ParentFolderScreen";
import VideosListScreenBase from "../video_course_feature/video_list_section/VideoListScreenBase";

const VideoCourseComponents = ({ state, handlers, video_ref }) => {
    const { t, i18n } = useTranslation();
    const { app_features_data, video_courses_data, video_course_api_response } = state;
    const { toggleModal, updateVideoCourseDataInState } = handlers;

    return (
        <>
            {app_features_data.video_course_ids?.length > 1 
            ? <VideoCoursesScreen
                    translate={t}
                    app_language={i18n.language}
                    paymentSuccessCallback={toggleModal}
                    video_courses_data={video_courses_data}
                    updateVideoCourseDataInState={updateVideoCourseDataInState}
                    video_course_api_response={video_course_api_response}
            />
            : video_course_api_response
                ? video_course_api_response.folder_details !== undefined 
                    ? <ParentFolderScreen
                        translate={t}
                        app_language={i18n.language}
                        paymentSuccessCallback={toggleModal}
                        course_api_response={video_course_api_response}
                        is_video_course={true}
                    />
                    : <VideosListScreenBase
                        translate={t}
                        app_language={i18n.language}
                        ref={video_ref}
                        paymentSuccessCallback={toggleModal}
                        video_course_api_response={video_course_api_response}
                        folder_id={null}
                    />
                : null
            }
        </>
    );
};

export default VideoCourseComponents;