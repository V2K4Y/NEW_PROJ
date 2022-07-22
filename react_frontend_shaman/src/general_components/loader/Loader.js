import LoaderImg from '../loader/loading.gif';
import styles from './Loader.module.css';

export const Loader = () => (
    <div className={styles.loading}>
        <img className={styles.loading_img} src={LoaderImg} alt="loader_img"/>
    </div>
);