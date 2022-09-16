import { Component, createRef } from 'react';
import styles from './DailyNewsAndCurrentAffairs.module.css'
import CurrentAffairsImg from './l2_assets/current_affairs.png';
import DailyNewsImg from './l2_assets/daily_news.png';
import CurrentAffairs from './current_affairs/CurrentAffairs';
import DailyNews from './daily_news/DailyNews';

export class DailyNewsAndCurrentAffairs extends Component {
    constructor(props) {
        super(props)
        this.ref_current_affair = createRef();
        this.daily_news_ref = createRef();
    }

    openDailyNewsPage() {
        this.daily_news_ref.current.toggleDailyNewsModal();
    }

    openCaListPage() {
        this.ref_current_affair.current.toggleCurrentAffairListModal();
    }

    render() {
        return (
            <>
                <div className={`row ${styles.daily_news_current_affairs_container}`}>
                    <div className="col-6 text-center">
                        <div className={styles.image_container} onClick={() => this.openDailyNewsPage()}>
                            <img className={styles.image} src={DailyNewsImg} alt="daily_news" ></img>
                        </div>
                        <div className={styles.text}>Daily News</div>
                    </div>
                    <div className="col-6 text-center" onClick={() => this.openCaListPage()} >
                        <div className={styles.image_container}>
                            <img className={styles.image} src={CurrentAffairsImg} alt="current_affairs"></img>
                        </div>
                        <div className={styles.text}>Current Affairs</div>
                    </div>
                </div>
                {this.props.ca_list_data.length ? <CurrentAffairs ref={this.ref_current_affair} ca_list_data={this.props.ca_list_data} concatNewCurrentAffairPageData={(page_no) => { this.props.concatNewCurrentAffairPageData(page_no) }} hide_ca_mini_list={true} /> : null}
                {this.props.dn_data.length ? <DailyNews ref={this.daily_news_ref} dn_data={this.props.dn_data} concatDailyNewsPageData={(page_no) => { this.props.concatDailyNewsPageData(page_no) }} hide_ca_mini_list={true} /> : null}
            </>
        )
    }
}

export default DailyNewsAndCurrentAffairs