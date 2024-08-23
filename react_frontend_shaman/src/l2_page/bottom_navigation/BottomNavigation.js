import { Component, createRef } from 'react';
import styles from "./BottomNavigation.module.css"
import { importAllImages, isIosMwebOpened } from '../../Constant';

const images = importAllImages(require.context('../../assests', false, /\.(gif|jpe?g|svg)$/));

export class BottomNavigation extends Component {

    constructor(props) {
        super(props);

        this.state = {
            active_tab: null
        };
        this.navigation_tabs = [
            createRef(),
            createRef(),
            createRef(),
            createRef(),
            createRef()
        ];
        this.last_active_tab = null;
        this.style_bottom_tab= {
            active_tab: { color: '#a71212', fontWeight: '600', padding: '0 0.5em' },
            inactive_tab: { color: '#4B4B4B', fontWeight: '400', padding: '0 0.5em' }
        };
    }

    tabSwitch(idx_tab) {
        // Deactivcate last active tab
        if (this.last_active_tab !== null && this.navigation_tabs[this.last_active_tab].current !== null) {
            this.navigation_tabs[this.last_active_tab].current.style.color = this.style_bottom_tab.inactive_tab.color;
            this.navigation_tabs[this.last_active_tab].current.style.fontWeight = this.style_bottom_tab.inactive_tab.fontWeight;
        }
        // Activate passed tab index
        this.navigation_tabs[idx_tab].current.style.color = this.style_bottom_tab.active_tab.color;
        this.navigation_tabs[idx_tab].current.style.fontWeight = this.style_bottom_tab.active_tab.fontWeight;
        // Update last index
        this.last_active_tab = idx_tab;
        // Update active tab
        this.setState({ active_tab: idx_tab });
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <div className={styles.bottom_nav} fixed="bottom">
                        <div className="row">
                            {this.props.app_features_data.tests_available
                                ? <div className="col text-center" ref={this.navigation_tabs[0]} style={{ padding: '0 0.5em' }}>
                                    <div onClick={() => this.props.tabSwitchL2Page(0)}>
                                        <img className={styles.icons} src={this.state.active_tab === 0 ? images[isIosMwebOpened() ? 'dashboard_active.svg' : 'home_active.svg'] : images[isIosMwebOpened() ? 'dashboard.svg' : 'home.svg']} alt="home" />
                                        <div className={styles.icons_name}>{isIosMwebOpened() ? 'Dashboard' : 'Home'}</div>
                                    </div>
                                </div>
                                : null
                            }
                            {this.props.app_features_data.ft_allow_live_classes
                                ? <div className="col text-center" ref={this.navigation_tabs[4]} style={this.style_bottom_tab.inactive_tab}>
                                    <div onClick={() => this.props.tabSwitchL2Page(4)}>
                                        <img className={styles.icons} src={this.state.active_tab === 4 ? images['live_active.svg'] : images['live.svg']} alt="home" />
                                        <div className={styles.icons_name}>Live</div>
                                    </div>
                                </div>
                                : null
                            }
                            {this.props.app_features_data.video_course_ids && this.props.app_features_data.video_course_ids.length > 0
                                ? <div className="col text-center" ref={this.navigation_tabs[3]} style={this.style_bottom_tab.inactive_tab}>
                                    <div onClick={() => this.props.tabSwitchL2Page(3)}>
                                        <img className={styles.icons} src={this.state.active_tab === 3 ? images['video_active.svg'] : images['video.svg']} alt="home" />
                                        <div className={styles.icons_name}>Videos</div>
                                    </div>
                                </div>
                                : null
                            }
                            {this.props.app_features_data.ft_allow_e_library > 0
                                ? <div className="col text-center" ref={this.navigation_tabs[2]} style={this.style_bottom_tab.inactive_tab}>
                                    <div onClick={() => this.props.tabSwitchL2Page(2)}>
                                        <img className={styles.icons} src={this.state.active_tab === 2 ? images['elibrary_active.svg'] : images['elibrary.svg']} alt="home" />
                                        <div className={styles.icons_name}>E-Library</div>
                                    </div>
                                </div>
                                : null
                            }
                            {this.props.app_features_data.tests_available
                                ? <div className="col text-center" ref={this.navigation_tabs[1]} style={this.style_bottom_tab.inactive_tab}>
                                    <div onClick={() => this.props.tabSwitchL2Page(1)}>
                                        <img className={styles.icons} src={this.state.active_tab === 1 ? images['tests_active.svg'] : images['tests.svg']} alt="home" />
                                        <div className={styles.icons_name} >Tests</div>
                                    </div>
                                </div>
                                : null
                            }
                        </div>
                    </div>
                </div>
            </div>
        )
    }
}

export default BottomNavigation