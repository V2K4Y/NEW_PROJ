import { BsFillPersonFill, BsGiftFill, BsBroadcast } from 'react-icons/bs';
import { RiLogoutBoxRLine, RiFileEditLine } from 'react-icons/ri';
import { MdContactSupport, MdRestorePage } from "react-icons/md";
import { IoHeartCircleOutline } from 'react-icons/io5';
import { IoMdDownload, IoIosSettings } from 'react-icons/io';
import { HiShare } from 'react-icons/hi';
import { FaRegCalendarAlt } from 'react-icons/fa';
import { CgNotes } from "react-icons/cg";
import { apn_data, isAppUpdatedToLatestVersion, getCourseOrExamKeyword, isIosMwebOpened, isPWAApp, isAppOpenedByAppleUserLooseCheck, isIosOrAndroidOpened, getAvailableLangauges, isIosAppOpened, isAndroidAppLiveBuild} from '../../Constant';
import { AiOutlineSchedule } from "react-icons/ai";
import { TbDeviceDesktopAnalytics } from "react-icons/tb";
import { GoPackage } from "react-icons/go";
import { RiShieldKeyholeLine } from "react-icons/ri";

export const getSidebarConfig = (t, state, ca_schedule_test_count, handlers) => {
    const {user_data, app_features_data, app_url, is_live_class_enabled} = state
    const {generateSidebarUrlAndOpenModal, logoutFunctionality} = handlers;
    const show_available_languages = getAvailableLangauges() !== null && Object.entries(getAvailableLangauges()).length > 1;

    return (
        [
            {
                condition: user_data.email !== null,
                icon: BsFillPersonFill,
                label: t("courses.sidebar.my_account"),
                action: () => generateSidebarUrlAndOpenModal("My Account")
            },
            {
                condition: isAppUpdatedToLatestVersion(4.2) && (user_data.level <= 7 || user_data.level === 10) && !isIosMwebOpened() && user_data.email !== null && (isAndroidAppLiveBuild() || isIosAppOpened() || isPWAApp()),
                icon: BsBroadcast,
                label: t("courses.sidebar.live_class_admin"),
                action: () => generateSidebarUrlAndOpenModal("Live Class Admin")
            },
            {
                condition: user_data.level !== 9 && isIosMwebOpened() && user_data.email !== null,
                icon: CgNotes,
                label: t("courses.sidebar.admin_panel"),
                action: () => generateSidebarUrlAndOpenModal("Admin Panel"),
            },
            {
                condition: isAppUpdatedToLatestVersion(5.0) && !isIosMwebOpened() && user_data.email !== null,
                icon: IoMdDownload,
                label: t("courses.sidebar.my_downloads"),
                action: () => generateSidebarUrlAndOpenModal("My Downloads")
            },
            {
                condition: user_data.email !== null,
                icon: RiFileEditLine,
                label: t("courses.sidebar.attempted_tests_and_quizzes"),
                action: () => generateSidebarUrlAndOpenModal("Attempted Tests And Quizzes"),
            },
            {
                condition: user_data.email !== null && ca_schedule_test_count,
                icon: AiOutlineSchedule,
                label: t("courses.sidebar.scheduled_tests"),
                action: () => generateSidebarUrlAndOpenModal("Scheduled Tests"),
                badge: ca_schedule_test_count
            },
            {
                condition: user_data.email !== null && app_features_data.ft_exam_calendar,
                icon: FaRegCalendarAlt,
                label: `${t(`courses.course_or_exam_keyword.${getCourseOrExamKeyword()}`)} ${t("courses.sidebar.calendar")}`,
                action: () => generateSidebarUrlAndOpenModal(`${getCourseOrExamKeyword()} Calendar`)
            },
            {
                condition: user_data.email !== null,
                icon: GoPackage,
                label: t("courses.sidebar.my_packages"),
                action: () => generateSidebarUrlAndOpenModal("My Packages")
            },
            {
                condition: isAppOpenedByAppleUserLooseCheck() && user_data.email !== null,
                icon: MdRestorePage,
                label: t("courses.sidebar.link_purchase"),
                action: () => generateSidebarUrlAndOpenModal("Link Purchase")
            },
            {
                condition: user_data.email !== null && is_live_class_enabled && !isPWAApp(),
                icon: TbDeviceDesktopAnalytics,
                label: t("courses.sidebar.live_class"),
                action: () => generateSidebarUrlAndOpenModal("Live Class")
            },
            {
                condition: user_data.email !== null && app_features_data.ft_refer_and_earn && !isIosAppOpened(),
                icon: BsGiftFill,
                label: t("courses.sidebar.refer_and_get_rewarded"),
                action: () => generateSidebarUrlAndOpenModal("Refer And Get Rewarded")
            },
            {
                condition: user_data.email !== null && (!isIosAppOpened()),
                icon: RiShieldKeyholeLine,
                label: t("courses.sidebar.activation_key"),
                action: () => generateSidebarUrlAndOpenModal("Activation Key")
            },
            {
                condition: isAppUpdatedToLatestVersion(4.1) && app_url && !isIosMwebOpened() && user_data.email !== null,
                icon: HiShare,
                label: t("courses.sidebar.share_app"),
                action: () => generateSidebarUrlAndOpenModal("Share App")
            },
            {
                condition: isAppUpdatedToLatestVersion(4.1) && app_url && !isIosMwebOpened() && user_data.email !== null,
                icon: IoHeartCircleOutline,
                label: t("courses.sidebar.rate_us"),
                action: () => generateSidebarUrlAndOpenModal("Rate us on App Store"),
            },
            {
                condition: isAppUpdatedToLatestVersion(4.1) && (app_features_data.contact_no || app_features_data.contact_email),
                icon: MdContactSupport,
                label: t("courses.sidebar.contact_us"),
                action: () => generateSidebarUrlAndOpenModal("Contact Us"),
            },
            {
                condition: (apn_data.apn_device_token !== null && apn_data.apn_key_id !== null) || (isIosOrAndroidOpened() && isAppUpdatedToLatestVersion(6.9) && show_available_languages),
                icon: IoIosSettings,
                label: t("courses.sidebar.settings"),
                action: () => generateSidebarUrlAndOpenModal("Settings")
            },
            {
                condition: user_data.email !== null,
                icon: RiLogoutBoxRLine,
                label: t("courses.sidebar.logout"),
                action: () => logoutFunctionality(),
            },
        ]
    )
}