import { Component } from 'react';
import { slide as Menu } from 'react-burger-menu';
import './L2Sidebar.css';
import { GiHamburgerMenu } from 'react-icons/gi';
import { BsFillPersonFill, BsCardList } from 'react-icons/bs';
import { RiLogoutBoxRLine, RiFileEditLine } from 'react-icons/ri';
import { egAPICall, BASE_URL, IPHONE_HOME_URL } from '../../Constant';

export default class L2Sidebar extends Component {
    constructor(props) {
        super(props)
    
        this.state = {
          myprofile_data: []
        }
      }

    componentWillMount() {
        let url = "/api/v2/userprofile?action=myaccount";
        let callback = (eg_this, resp) => {
            eg_this.setState({
                myprofile_data: resp.result.data,
            });
        }
        egAPICall(url, callback, this);
    }

    OpenMyProfile = () => {
        window.open(`${BASE_URL}/my_profile?bottom_tab_class_identifier=TSfbLink_Maccount&open_activity_argument=my_account&bottom_nav_ng_click_handler=getCitiesStates`, '_self');
    }

    openAttemptedTest() {
        window.open(`${BASE_URL}/my_profile?bottom_tab_class_identifier=TSfbLink_MAttempted&open_activity_argument=TS_AttemptTests`, '_self');
    }

    openOrderHistory() {
        window.open(`${BASE_URL}/my_profile?bottom_tab_class_identifier=TSfbLink_Mpackages&open_activity_argument=package_info&bottom_nav_ng_click_handler=getUserTransactions`, '_self');
    }

    logoutFunctionality() {
        window.confirm("Do you really want to logout");
        document.cookie = "eg_user= ; expires=Thu, 01 Jan 1970 00:00:00 UTC;";
        window.open(`${BASE_URL}/login?next=${IPHONE_HOME_URL}`, '_self');
    }

    render() {
        return (
            <div className="row">
                <Menu customBurgerIcon={ <GiHamburgerMenu></GiHamburgerMenu> } className="col-12">
                    <div className="sidebar_pannel_container sidebar_top_container">
                        <img src={`${BASE_URL}${this.state.myprofile_data.profile_image}`} className="sidebar_profile_img" alt="profile_img"></img>
                        <div className="sidebar_top_text">
                            {this.state.myprofile_data.name}
                        </div>
                    </div>
                    <div className="sidebar_hr_line">.</div>
                    <div className="sidebar_pannel_container" onClick={() => this.OpenMyProfile()}>
                        <div className="sidebar_icons">
                            <BsFillPersonFill></BsFillPersonFill>
                        </div>
                        <div className="sidebar_text">
                            My Account
                        </div>
                    </div>
                    <div className="sidebar_pannel_container" onClick={() => this.openAttemptedTest()}>
                        <div className="sidebar_icons">
                            <RiFileEditLine></RiFileEditLine>
                        </div>
                        <div className="sidebar_text">
                            Attempted Tests
                        </div>
                    </div>
                    <div className="sidebar_pannel_container" onClick={() => this.openOrderHistory()}>
                        <div className="sidebar_icons">
                            <BsCardList></BsCardList>
                        </div>
                        <div className="sidebar_text">
                            Order History
                        </div>
                    </div>
                    <div className="sidebar_pannel_container" onClick={() => this.logoutFunctionality()}>
                        <div className="sidebar_icons">
                            <RiLogoutBoxRLine></RiLogoutBoxRLine>
                        </div>
                        <div className="sidebar_text">
                            Logout
                        </div>
                    </div>
                </Menu>
            </div>
        )
    }
}
