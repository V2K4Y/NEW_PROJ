import { Component, createRef } from 'react';
import styles from './HeaderL2.module.css';
import { RiArrowDownSLine } from 'react-icons/ri';
import { AiOutlineHome } from "react-icons/ai";
import { BASE_URL, DISABLE_HOMEPAGE_WEBVIEW, getAvailableLangauges, isAppOpenedByAppleUserLooseCheck, isIosOrAndroidOpened, isIosMwebOpened } from '../Constant';
import Coi from '../course_of_interest/Coi';
import Sidebar from './l2_sidebar/L2Sidebar'
import LanguageSelector from './LanguageSelector';

export class HeaderL2 extends Component {
    constructor(props) {
        super(props);
        this.state = {
            show_coi: false
        };
        this.coi_ref = createRef();
        this.available_languages_length = getAvailableLangauges() !== null ? Object.entries(getAvailableLangauges()).length : 0;
    }

    toggleCoiModal(toggle_state) {
        this.setState({ show_coi: toggle_state });
    }

    openHomepage() {
        if (!isIosMwebOpened()) {
            window.redirectToPassedURLOrOpenL2AsPerCOICookie(null, true);
            return;
        }
        // If key is present then execute the back functionality else open the URL
        if (sessionStorage.getItem('is_homepage_visited')) {
            window.history.back();
        } else {
            let target_url = BASE_URL;
            if ((window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: minimal-ui)').matches)) {
                // If PWA, then as per its flow of making UI same as that of iPhone app, we need to pass this query argument. In-fact the first URL which PWA app opens after login, is that of homepage with the same query argument.
                target_url += '?app_homepage=1';
            }
            window.open(target_url, '_self');
        }
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <div className={`d-flex ${styles.l2_header}`}>
                        <Sidebar translate={this.props.translate} app_language={this.props.app_language} pageWrapId={'page-wrap'} outerContainerId={'outer-container'} toggleLoginModal={this.props.toggleLoginModal} toggleL2Modal={this.props.toggleL2Modal} app_features_data={this.props.app_features_data} user_data={this.props.user_data} app_data={this.props.app_data} testAppToggleModal={this.props.testAppToggleModal} is_live_class_enabled={this.props.is_live_class_enabled} updateUserDataState={this.props.updateUserDataState} l2_id={this.props.l2_id} l2_name={this.props.l2_name} />
                        <div onClick={() => this.toggleCoiModal(true)} className={styles.l2_name}> {this.props.l2_name} <RiArrowDownSLine className={styles.down_arrow}></RiArrowDownSLine> </div>
                        {!isAppOpenedByAppleUserLooseCheck() && !DISABLE_HOMEPAGE_WEBVIEW.includes(BASE_URL)
                            ? <div className='d-flex' style={{ marginInlineEnd: isIosOrAndroidOpened() || this.available_languages_length <= 1 ? '10px' : '0' }} onClick={() => this.openHomepage()}>
                                <div className='m-auto' style={{ width: '1.5em', height: '1.5em' }}>
                                    <AiOutlineHome style={{ fontSize: '1.4em' }} />
                                </div>
                            </div>
                            : null
                        }
                        {isIosMwebOpened() && this.available_languages_length > 1 ? <LanguageSelector updateTestPageLangauge={this.props.updateTestPageLangauge} /> : null}
                    </div>
                    {this.state.show_coi 
                        ? <Coi toggleL2Modal={this.props.toggleL2Modal} l2_id={this.props.l2_id} user_data={this.props.user_data} toggleCoiModal={() => this.toggleCoiModal(false)}></Coi>
                        : null
                    }
                </div>
            </div>
        )
    }
}

export default HeaderL2